import { ethers, network, upgrades } from "hardhat";
import { isContractDeployed, deployContract, askQuestion } from "./utils";
import { NFTAuctionFactory__factory } from "../../typechain-types";

async function main() {
  const networkname = network.name;
  const [, , seller] = await ethers.getSigners();
  const sellerAddress = await seller.getAddress();

  console.log("🚀 当前网络:", networkname);
  console.log(
    "👤 卖家账户:",
    sellerAddress,
    "💰 账户余额:",
    (await seller.provider.getBalance(sellerAddress)).toString()
  );

  //（1）卖家（Test3）调用拍卖合约工厂的createAuction函数创建拍卖，设置参数：
  //加载NFTAuctionFactoryProxy合约
  let NFTAuctionFactoryProxyAddress = isContractDeployed(
    networkname,
    "NFTAuctionFactoryProxy"
  );
  if (!NFTAuctionFactoryProxyAddress) {
    throw new Error("NFTAuctionFactoryProxy合约未部署，请先部署");
  }
  // 使用 TypeChain 生成的工厂绑定合约
  const NFTAuctionFactoryProxy = NFTAuctionFactory__factory.connect(
    NFTAuctionFactoryProxyAddress,
    seller // 默认使用 seller 签名者
  );
  //加载TestNFT合约
  let TestNFTAddress = isContractDeployed(networkname, "TestNFT");
  if (!TestNFTAddress) {
    throw new Error("TestNFT合约未部署，请先部署");
  }
  const TestNFT = await ethers.getContractAt("TestNFT", TestNFTAddress);

  //创建拍卖
  let auctionAddress = await NFTAuctionFactoryProxy.getAuction(1);
  if (auctionAddress === ethers.ZeroAddress) {
    const tx = await NFTAuctionFactoryProxy.createAuction(
      TestNFTAddress,
      1,
      ethers.parseEther("0.01"),
      3600,
      ethers.ZeroAddress
    );
    const receipt = await tx.wait();
    const auctionCreatedEvent = receipt?.logs.find((log) => {
      try {
        const parsedLog = NFTAuctionFactoryProxy.interface.parseLog(log);
        return parsedLog?.name === "AuctionCreated";
      } catch (e) {
        return false;
      }
    });
    if (!auctionCreatedEvent) {
      throw new Error("未能找到AuctionCreated事件");
    }
    //从解析结果中提取 `auctionAddress` 参数即为新创建的拍卖合约地址
    const parsedLog =
      NFTAuctionFactoryProxy.interface.parseLog(auctionCreatedEvent);
    auctionAddress = parsedLog?.args.auctionAddress;
    console.log("✅ tokenId=1 的拍卖已创建成功，拍卖地址：", auctionAddress);
  } else {
    console.log("⚠️ tokenId=1 的拍卖已存在，无需创建,地址：", auctionAddress);
  }

  console.log("✅ 创建 tokenId=1 的拍卖--完成");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
