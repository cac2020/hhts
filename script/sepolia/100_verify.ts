import { ethers, network, run, upgrades } from "hardhat";
import { isContractDeployed, deployContract, askQuestion } from "./utils";

async function main() {
  const networkname = network.name;
  const [deployer, admin, seller, bidder1, bidder2] = await ethers.getSigners();
  const deployerAddress = await deployer.getAddress();
  const adminAddress = await admin.getAddress();
  const sellerAddress = await seller.getAddress();
  const bidder1Address = await bidder1.getAddress();
  const bidder2Address = await bidder2.getAddress();
  console.log("🚀 当前网络:", networkname);

  // 等待区块确认后再验证（建议至少5个确认）
  //await new Promise((r) => setTimeout(r, 60000));

  //验证TestERC20 合约
  //命令行验证：hh verify --network sepolia 0x7E7B20DCe5a4a91530387E9bEF965596E42F59df 0x5f55Fd9F910976F4905cBc897E36f6B53b1e815B
  console.log("🚀 TestERC20 开始验证合约...");
  let ERC20Address = isContractDeployed(networkname, "TestERC20");
  if (!ERC20Address) {
    throw new Error("TestERC20合约未部署，请先部署");
  }
  await run("verify:verify", {
    address: ERC20Address,
    constructorArguments: [deployerAddress],
  });
  console.log("✅ TestERC20 合约已验证 on Etherscan!\n");

  //验证TestERC20 合约
  //命令行验证：hh verify --network sepolia 0x4e5C453d149bD645ED2172F86c1b83B38A02bD15 0x5f55Fd9F910976F4905cBc897E36f6B53b1e815B
  console.log("🚀 TestNFT 开始验证合约...");
  let NFTAddress = isContractDeployed(networkname, "TestNFT");
  if (!NFTAddress) {
    throw new Error("TestNFT合约未部署，请先部署");
  }
  await run("verify:verify", {
    address: NFTAddress,
    constructorArguments: [deployerAddress],
  });
  console.log("✅ TestNFT 合约已验证 on Etherscan!\n");

  //验证ETHAggreagatorV3 合约
  //命令行验证：hh verify --network sepolia --contract contracts/test/AggreagatorV3.sol:AggreagatorV3 0x1e85D7dA57c66D56e97246bC8c05D901E43Febe1 18 1000
  console.log("🚀 ETHAggreagatorV3 开始验证合约...");
  let eth2usdAddress = isContractDeployed(networkname, "ETHAggreagatorV3");
  if (!eth2usdAddress) {
    throw new Error("ETHAggreagatorV3合约未部署，请先部署");
  }
  await run("verify:verify", {
    address: eth2usdAddress,
    constructorArguments: [18, 1000],
    contract: "contracts/test/AggreagatorV3.sol:AggreagatorV3",
  });
  console.log("✅ ETHAggreagatorV3 合约已验证 on Etherscan!\n");

  //验证ERC20AggreagatorV3 合约
  //命令行验证：hh verify --network sepolia --contract contracts/test/AggreagatorV3.sol:AggreagatorV3 0xDC9e1119aCE18B22241e5f69317eb75DA3F23318 18 1
  console.log("🚀 ERC20AggreagatorV3 开始验证合约...");
  let erc20usdAddress = isContractDeployed(networkname, "ERC20AggreagatorV3");
  if (!erc20usdAddress) {
    throw new Error("ERC20AggreagatorV3合约未部署，请先部署");
  }
  await run("verify:verify", {
    address: erc20usdAddress,
    constructorArguments: [18, 1],
    contract: "contracts/test/AggreagatorV3.sol:AggreagatorV3",
  });
  console.log("✅ ERC20AggreagatorV3 合约已验证 on Etherscan!\n");

  //验证PriceFeed 合约
  //命令行验证：hh verify --network sepolia 0xe74d235472c0698E4Bd8Aa2Bd9C6A590bd6da909
  console.log("🚀 PriceFeed 开始验证合约...");
  let pricefeedAddress = isContractDeployed(networkname, "PriceFeed");
  if (!pricefeedAddress) {
    throw new Error("PriceFeed合约未部署，请先部署");
  }
  await run("verify:verify", {
    address: pricefeedAddress,
    constructorArguments: [],
  });
  console.log("✅ PriceFeed 合约已验证 on Etherscan!\n");

  //验证FeeManager 合约
  //命令行验证：hh verify --network sepolia 0x5d4D78F38d75256135529Ff674Ecab5dFa11b2Fc 200 0xa30c6366ff2ED4C4Be26575C0692603EE3AF68ED
  console.log("🚀 FeeManager 开始验证合约...");
  let feeManagerAddress = isContractDeployed(networkname, "FeeManager");
  if (!feeManagerAddress) {
    throw new Error("FeeManager合约未部署，请先部署");
  }
  await run("verify:verify", {
    address: feeManagerAddress,
    constructorArguments: [200, adminAddress],
  });
  console.log("✅ FeeManager 合约已验证 on Etherscan!\n");

  //验证NFTAuction 合约
  //命令行验证：hh verify --network sepolia 0x67956E0aB32a1419Bd6772EEa06eA2BF1707f378
  console.log("🚀 NFTAuction 开始验证合约...");
  let nftAuctionAddress = isContractDeployed(networkname, "NFTAuction");
  if (!nftAuctionAddress) {
    throw new Error("NFTAuction合约未部署，请先部署");
  }
  await run("verify:verify", {
    address: nftAuctionAddress,
    constructorArguments: [],
  });
  console.log("✅ NFTAuction 合约已验证 on Etherscan!\n");

  //验证NFTAuctionFactoryProxy 合约
  //Etherscan 只需要验证 逻辑合约 代理合约不需要验证
  //命令行验证：hh verify --network sepolia --contract contracts/NFTAuctionFactory.sol:NFTAuctionFactory 实现合约地址
  console.log("🚀 NFTAuctionFactoryProxy 开始验证合约...");
  let NFTAuctionFactoryProxyAddress = isContractDeployed(
    networkname,
    "NFTAuctionFactoryProxy"
  );
  if (!NFTAuctionFactoryProxyAddress) {
    throw new Error("NFTAuctionFactoryProxy合约未部署，请先部署");
  }
  console.log(
    "🚀 NFTAuctionFactoryProxy 代理合约地址：",
    NFTAuctionFactoryProxyAddress
  );

  //查询逻辑合约
  const implAddress = await upgrades.erc1967.getImplementationAddress(
    NFTAuctionFactoryProxyAddress
  );
  console.log("🚀 NFTAuctionFactoryProxy 逻辑合约地址：", implAddress);
  //验证逻辑合约
  await run("verify:verify", {
    address: implAddress,
    constructorArguments: [],
    contract: "contracts/NFTAuctionFactory.sol:NFTAuctionFactory",
  });
  console.log("✅ NFTAuctionFactoryProxy 合约已验证 on Etherscan!\n");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
