import { ethers, network } from "hardhat";
import { isContractDeployed, saveDeployment, askQuestion } from "./utils";

async function main() {
  const networkname = network.name;
  const [deployer, admin] = await ethers.getSigners();
  const deployerAddress = await deployer.getAddress();
  const adminAddress = await admin.getAddress();

  console.log("🚀 当前网络:", networkname);
  console.log(
    "👤 部署账户:",
    deployerAddress,
    "💰 账户余额:",
    (await deployer.provider.getBalance(deployerAddress)).toString()
  );
  console.log(
    "👤 管理员账户:",
    adminAddress,
    "💰 账户余额:",
    (await admin.provider.getBalance(adminAddress)).toString()
  );

  //（1）开发人员账户（Test1）部署喂价器合约；
  let pricefeedAddress = isContractDeployed(networkname, "PriceFeed");
  let pricefeed;
  if (pricefeedAddress) {
    console.log(`⚠️ PriceFeed已存在部署：${pricefeedAddress}`);
    pricefeed = await ethers.getContractAt("PriceFeed", pricefeedAddress);
  } else {
    pricefeed = await ethers.deployContract("PriceFeed", []);
    await pricefeed.waitForDeployment();
    pricefeedAddress = pricefeed.target.toString();
    console.log("✅ PriceFeed合约已部署到:", pricefeedAddress);
    //保存部署信息
    await saveDeployment(networkname, {
      PriceFeed: pricefeedAddress,
    });
  }
  //（2）开发人员账户（Test1）获取已部署的两个预言机合约地址设置到喂价器里；
  let answer = await askQuestion("是否设置ETH和erc20代币喂价器地址？(y/n): ");
  if (answer.toLowerCase() === "y") {
    let ERC20Address = isContractDeployed(networkname, "TestERC20");
    if (!ERC20Address) {
      throw new Error("TestERC20合约未部署，请先部署");
    }
    let erc20usdAddress = isContractDeployed(networkname, "ERC20AggreagatorV3");
    if (!erc20usdAddress) {
      throw new Error("ERC20AggreagatorV3合约未部署，请先部署");
    }
    let eth2usdAddress = isContractDeployed(networkname, "ETHAggreagatorV3");
    if (!eth2usdAddress) {
      throw new Error("ETHAggreagatorV3合约未部署，请先部署");
    }

    const tx1 = await pricefeed.setFeedPrice(
      ethers.ZeroAddress,
      eth2usdAddress
    );
    console.log("设置ETH喂价器交易已发送，交易哈希:", tx1.hash);
    const receipt1 = await tx1.wait();
    console.log("设置ETH喂价器交易已确认，区块号:", receipt1?.blockNumber);

    const tx2 = await pricefeed.setFeedPrice(ERC20Address, erc20usdAddress);
    console.log("设置erc20喂价器交易已发送，交易哈希:", tx2.hash);
    const receipt2 = await tx2.wait();
    console.log("设置erc20喂价器交易已确认，区块号:", receipt2?.blockNumber);

    console.log("✅ PriceFeed合约已设置ETH和erc20代币喂价器地址");
  }
  //（3）如果需要，开发人员账户（Test1）转移所有权给管理员（Test2），之后由管理员（Test2）管理预言机的更新；
  answer = await askQuestion(
    "是否转移PriceFeed合约所有权给管理员账户？(y/n): "
  );
  if (answer.toLowerCase() === "y") {
    const tx = await pricefeed.transferOwnership(adminAddress);
    console.log("转移所有权交易已发送，交易哈希:", tx.hash);
    const receipt = await tx.wait();
    console.log("转移所有权交易已确认，区块号:", receipt?.blockNumber);
    const owner = await pricefeed.owner();
    console.log(
      "✅ PriceFeed合约所有权已转移到管理员账户",
      owner === adminAddress
    );
  }

  console.log("✅ PriceFeed喂价器合约部署以及初始化--完成");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
