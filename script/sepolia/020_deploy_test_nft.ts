import { ethers, network } from "hardhat";
import { isContractDeployed, deployContract, askQuestion } from "./utils";

async function main() {
  const networkname = network.name;
  const [deployer, , seller] = await ethers.getSigners();
  const deployerAddress = await deployer.getAddress();
  const sellerAddress = await seller.getAddress();

  console.log("🚀 当前网络:", networkname);
  console.log(
    "👤 部署账户:",
    deployerAddress,
    "💰 账户余额:",
    (await deployer.provider.getBalance(deployerAddress)).toString()
  );
  console.log(
    "👤 卖家账户:",
    sellerAddress,
    "💰 账户余额:",
    (await seller.provider.getBalance(sellerAddress)).toString()
  );

  //（1）开发人员账户（Test1）部署 TestNFT 合约
  let NFTAddress = isContractDeployed(networkname, "TestNFT");
  let NFT = await deployContract(networkname, "TestNFT", NFTAddress, [
    deployerAddress,
  ]);
  NFTAddress = NFT.target.toString();
  //（2）开发人员账户（Test1）转移所有权（transferOwnership）给卖家账户（Test3）；
  let answer = await askQuestion("开发人员账户转移所有权给卖家账户？(y/n): ");
  if (answer.toLowerCase() === "y") {
    await NFT.transferOwnership(sellerAddress);
    const owner = await NFT.connect(seller).owner();
    console.log("✅ NFT合约所有权已转移到卖家账户", owner === sellerAddress);
  }
  //（3）卖家（Test3）铸造NFT；
  answer = await askQuestion("卖家是否铸造NFT？(y/n): ");
  if (answer.toLowerCase() === "y") {
    //铸造两个NFT
    await NFT.connect(seller).safeMint(seller.address);
    await NFT.connect(seller).safeMint(seller.address);
    console.log(
      "✅ 铸造NFT成功， tokenId=1的NFT地址：",
      await NFT.ownerOf(1),
      "tokenId=2的NFT地址：",
      await NFT.ownerOf(2)
    );
  }

  console.log("✅ NFT合约部署以及初始化--完成");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
