import { ethers, network } from "hardhat";
import { isContractDeployed, saveDeployment } from "./utils";

async function main() {
  const networkname = network.name;
  const [deployer] = await ethers.getSigners();
  const deployerAddress = await deployer.getAddress();

  console.log("🚀 当前网络:", networkname);
  console.log(
    "👤 部署账户:",
    deployerAddress,
    "💰 账户余额:",
    (await deployer.provider.getBalance(deployerAddress)).toString()
  );

  //（1）开发人员账户（Test1）部署ETH预言机；
  let ethPriceFeed;
  let eth2usdAddress = isContractDeployed(networkname, "ETHAggreagatorV3");
  if (eth2usdAddress) {
    console.log(`⚠️ ETHAggreagatorV3已存在部署：${eth2usdAddress}`);
    ethPriceFeed = await ethers.getContractAt("AggreagatorV3", eth2usdAddress);
  } else {
    ethPriceFeed = await ethers.deployContract("AggreagatorV3", [18, 1000]);
    await ethPriceFeed.waitForDeployment();
    eth2usdAddress = ethPriceFeed.target.toString();
    console.log("✅ ETHAggreagatorV3合约已部署到:", eth2usdAddress);
    //保存部署信息
    await saveDeployment(networkname, { ETHAggreagatorV3: eth2usdAddress });
  }

  //（2）开发人员账户（Test1）部署ERC20代币预言机；
  let erc20PriceFeed;
  let erc20usdAddress = isContractDeployed(networkname, "ERC20AggreagatorV3");
  if (erc20usdAddress) {
    console.log(`⚠️ ERC20AggreagatorV3已存在部署：${erc20usdAddress}`);
    erc20PriceFeed = await ethers.getContractAt(
      "AggreagatorV3",
      erc20usdAddress
    );
  } else {
    erc20PriceFeed = await ethers.deployContract("AggreagatorV3", [18, 1]);
    await erc20PriceFeed.waitForDeployment();
    erc20usdAddress = erc20PriceFeed.target.toString();
    console.log("✅ ERC20AggreagatorV3合约已部署到:", erc20usdAddress);
    //保存部署信息
    await saveDeployment(networkname, {
      ERC20AggreagatorV3: erc20usdAddress,
    });
  }

  console.log("✅ ETH预言机以及ERC20代币预言机部署以及初始化--完成");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
