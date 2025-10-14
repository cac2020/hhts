import { ethers, network } from "hardhat";
import { isContractDeployed, deployContract, askQuestion } from "./utils";

async function main() {
  const networkname = network.name;
  const [deployer, admin, , , bidder2] = await ethers.getSigners();
  const deployerAddress = await deployer.getAddress();
  const adminAddress = await admin.getAddress();
  const bidder2Address = await bidder2.getAddress();

  //只读查询（余额、状态、常量等） 不需要等待交易确认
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
  console.log(
    "👤 买家2账户:",
    bidder2Address,
    "💰 账户余额:",
    (await bidder2.provider.getBalance(bidder2Address)).toString()
  );

  //（1）开发人员账户（Test1）部署 TestERC20 合约
  let ERC20Address = isContractDeployed(networkname, "TestERC20");
  let ERC20 = await deployContract(networkname, "TestERC20", ERC20Address, [
    deployerAddress,
  ]);
  ERC20Address = ERC20.target.toString();
  //（2）开发人员账户（Test1）转移所有权（transferOwnership）给管理员（Test2）；
  const owner = await ERC20.owner();
  console.log("ERC20合约所有权：" + owner);
  let answer = await askQuestion("开发人员账户转移所有权给管理员账户？(y/n): ");
  if (answer.toLowerCase() === "y") {
    console.log("正在转移所有权...");
    const tx = await ERC20.connect(deployer).transferOwnership(adminAddress);
    console.log("交易已发送，交易哈希:", tx.hash);
    //使用 await 等待交易确认
    const receipt = await tx.wait(); // 等待并获取交易回执
    console.log("交易已确认，区块号:", receipt.blockNumber);
    const owner = await ERC20.connect(admin).owner();
    console.log("✅ ERC20合约所有权已转移到：" + owner);
  }
  //（3）管理员账户（Test2）进行铸币、转账给买家2（Test5）；
  answer = await askQuestion("是否进行铸币给买家2？(y/n): ");
  if (answer.toLowerCase() === "y") {
    //转账 铸币操作 需要等待确认
    const tx = await ERC20.connect(admin).mint(
      bidder2Address,
      100000000000000000000n
    );
    console.log("铸币交易已发送，交易哈希:", tx.hash);
    //使用 await 等待交易确认
    const receipt = await tx.wait(); // 等待并获取交易回执
    console.log("铸币交易已确认，区块号:", receipt.blockNumber);
    //检查余额是否正确
    const bidder2Balance = await ERC20.balanceOf(bidder2Address);
    console.log(
      "✅ 铸币成功，给买家2账户" +
        bidder2Address +
        "，余额：" +
        bidder2Balance.toString()
    );
  }

  console.log("✅ ERC20合约部署以及初始化--完成");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
