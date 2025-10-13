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
    [200, deployerAddress]
  );

  //（2）开发人员账户（Test1）设置阈值和费率；
  let answer = await askQuestion("是否初始化阈值和费率？(y/n): ");
  if (answer.toLowerCase() === "y") {
    await feeManager.setTieredRate(10000000000000, 800);
    await feeManager.setTieredRate(20000000000000, 500);
    await feeManager.setTieredRate(30000000000000, 300);
    console.log("✅ FeeManager合约已初始化阈值和费率");
  }

  //（3）如果需要，开发人员账户（Test1）转移所有权给管理员（Test2），之后由管理员（Test2）管理预言机的更新；
  answer = await askQuestion(
    "是否转移FeeManager合约所有权给管理员账户？(y/n): "
  );
  if (answer.toLowerCase() === "y") {
    await feeManager.transferOwnership(adminAddress);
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
