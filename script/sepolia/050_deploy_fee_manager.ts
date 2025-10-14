import { ethers, network } from "hardhat";
import { isContractDeployed, deployContract, askQuestion } from "./utils";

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
  let feeManagerAddress = isContractDeployed(networkname, "FeeManager");
  let feeManager = await deployContract(
    networkname,
    "FeeManager",
    feeManagerAddress,
    [200, adminAddress]
  );

  //（2）开发人员账户（Test1）设置阈值和费率；
  let answer = await askQuestion("是否初始化阈值和费率？(y/n): ");
  if (answer.toLowerCase() === "y") {
    const tx1 = await feeManager.setTieredRate(10, 800);
    console.log("1设置阈值和费率交易已发送，交易哈希:", tx1.hash);
    const receipt1 = await tx1.wait();
    console.log("1设置阈值和费率交易已确认，区块号:", receipt1?.blockNumber);

    const tx2 = await feeManager.setTieredRate(20, 500);
    console.log("2设置阈值和费率交易已发送，交易哈希:", tx2.hash);
    const receipt2 = await tx2.wait();
    console.log("2设置阈值和费率交易已确认，区块号:", receipt2?.blockNumber);

    const tx3 = await feeManager.setTieredRate(30, 300);
    console.log("3设置阈值和费率交易已发送，交易哈希:", tx3.hash);
    const receipt3 = await tx3.wait();
    console.log("3设置阈值和费率交易已确认，区块号:", receipt3?.blockNumber);
    console.log("✅ FeeManager合约已初始化阈值和费率");
  }

  //（3）如果需要，开发人员账户（Test1）转移所有权给管理员（Test2），之后由管理员（Test2）管理预言机的更新；
  answer = await askQuestion(
    "是否转移FeeManager合约所有权给管理员账户？(y/n): "
  );
  if (answer.toLowerCase() === "y") {
    const tx = await feeManager.transferOwnership(adminAddress);
    console.log("转移FeeManager合约所有权交易已发送，交易哈希:", tx.hash);
    const receipt = await tx.wait();
    console.log(
      "转移FeeManager合约所有权交易已确认，区块号:",
      receipt?.blockNumber
    );
    const owner = await feeManager.owner();
    console.log(
      "✅ FeeManager合约所有权已转移到管理员账户",
      owner === adminAddress
    );
  }

  console.log("✅ FeeManager合约部署以及初始化--完成");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
