import { ethers, network } from "hardhat";
import { isContractDeployed, deployContract } from "./utils";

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

  //（1）开发人员账户（Test1）部署拍卖合约：
  let nftAuctionAddress = isContractDeployed(networkname, "NFTAuction");
  const nftAuction = await deployContract(
    networkname,
    "NFTAuction",
    nftAuctionAddress,
    []
  );

  //注意：NFTAuction没有继承@openzeppelin/contracts/access/Ownable.sol，本身也没有所有权的业务场景，仅作为克隆体模板使用

  console.log("✅ NFTAuction合约部署以及初始化--完成");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
