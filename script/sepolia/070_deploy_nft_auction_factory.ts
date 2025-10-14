import { ethers, network, upgrades } from "hardhat";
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

  //（1）开发人员账户（Test1）部署拍卖合约工厂,初始化参数：nftAuctionAddress, pricefeedAddress, feeManagerAddress
  let NFTAuctionFactoryProxy;
  let NFTAuctionFactoryProxyAddress = isContractDeployed(
    networkname,
    "NFTAuctionFactoryProxy"
  );

  if (NFTAuctionFactoryProxyAddress) {
    console.log(
      `⚠️ NFTAuctionFactoryProxy已存在部署：${NFTAuctionFactoryProxyAddress}`
    );
    NFTAuctionFactoryProxy = await ethers.getContractAt(
      "NFTAuctionFactory",
      NFTAuctionFactoryProxyAddress
    );
  } else {
    let nftAuctionAddress = isContractDeployed(networkname, "NFTAuction");
    if (!nftAuctionAddress) {
      throw new Error("NFTAuction合约未部署，请先部署");
    }
    let pricefeedAddress = isContractDeployed(networkname, "PriceFeed");
    if (!pricefeedAddress) {
      throw new Error("PriceFeed合约未部署，请先部署");
    }
    let feeManagerAddress = isContractDeployed(networkname, "FeeManager");
    if (!feeManagerAddress) {
      throw new Error("FeeManager合约未部署，请先部署");
    }
    const NFTAuctionFactory = await ethers.getContractFactory(
      "NFTAuctionFactory"
    );
    NFTAuctionFactoryProxy = await upgrades.deployProxy(
      NFTAuctionFactory,
      [nftAuctionAddress, pricefeedAddress, feeManagerAddress],
      {
        initializer: "initialize",
        kind: "uups", //默认是transparent
      }
    );
    NFTAuctionFactoryProxyAddress = await NFTAuctionFactoryProxy.getAddress();
  }
  await saveDeployment(networkname, {
    NFTAuctionFactoryProxy: NFTAuctionFactoryProxyAddress,
  });

  //（2）开发人员账户（Test1）转移所有权（transferOwnership）给管理员（Test2）；
  let answer = await askQuestion(
    "是否转移NFTAuctionFactoryProxy合约所有权给管理员账户？(y/n): "
  );
  if (answer.toLowerCase() === "y") {
    const tx = await NFTAuctionFactoryProxy.connect(deployer).transferOwnership(
      adminAddress
    );
    console.log(
      "转移NFTAuctionFactoryProxy合约所有权交易已发送，交易哈希:",
      tx.hash
    );
    const receipt = await tx.wait();
    console.log(
      "转移NFTAuctionFactoryProxy合约所有权交易已确认，区块号:",
      receipt?.blockNumber
    );
    const owner = await NFTAuctionFactoryProxy.owner();
    console.log(
      "✅ NFTAuctionFactoryProxy合约所有权已转移给管理员账户:",
      owner === adminAddress
    );
  }

  console.log("✅ NFTAuctionFactoryProxy合约部署以及初始化--完成");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
