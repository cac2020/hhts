import hre, { ethers, network, upgrades } from "hardhat";
import fs from "fs";
import path from "path";

// 部署信息文件路径
const DEPLOY_FILE = path.join(__dirname, "./deployed.json");

/**
 * 保存部署信息到文件
 * @param networkName 网络名称，用作部署信息的键名
 * @param address 部署地址，要保存的合约地址
 */
async function saveDeployment(
  networkName: string,
  contractInfo: Record<string, string>
) {
  // 初始化部署信息对象
  let deployments: { [key: string]: { [contractName: string]: string } } = {};

  // 如果部署文件已存在，则读取现有内容
  if (fs.existsSync(DEPLOY_FILE)) {
    deployments = JSON.parse(fs.readFileSync(DEPLOY_FILE, "utf8"));
  }

  // 如果该网络已有部署信息，则合并；否则新建
  if (!deployments[networkName]) {
    deployments[networkName] = {};
  }
  Object.assign(deployments[networkName], contractInfo);

  // 将更新后的部署信息写入文件，格式化为易读的JSON格式
  fs.writeFileSync(DEPLOY_FILE, JSON.stringify(deployments, null, 2));
}

/**
 * 检查指定网络和合约是否已经部署
 * @param networkName 网络名称
 * @param contractName 合约名称
 * @returns 如果已部署则返回合约地址，否则返回 null
 */
function isContractDeployed(
  networkName: string,
  contractName: string
): string | null {
  if (!fs.existsSync(DEPLOY_FILE)) {
    return null;
  }

  const deployed = JSON.parse(fs.readFileSync(DEPLOY_FILE, "utf8"));
  // 检查网络和合约是否存在
  if (deployed[networkName] && deployed[networkName][contractName]) {
    return deployed[networkName][contractName];
  }

  return null;
}

/**
 * 部署智能合约或获取已部署合约实例
 * @param contractName 合约名称
 * @param deployerAddress 已部署合约地址，如果为null则重新部署
 * @param initializerArgs 合约初始化参数数组，默认为空数组
 * @returns Promise<any> 返回合约实例
 */
async function deployContract(
  networkname: string,
  contractName: string,
  contractAddress: string | null,
  initializerArgs: any[] = []
): Promise<any> {
  let contract;
  if (contractAddress) {
    console.log(`⚠️ ${contractName} 已存在部署：${contractAddress}`);
    contract = await ethers.getContractAt(contractName, contractAddress);
  } else {
    contract = await ethers.deployContract(contractName, initializerArgs);
    await contract.waitForDeployment();
    contractAddress = contract.target.toString();
    console.log("✅ " + contractName + "合约已部署到:", contractAddress);
    //保存部署信息
    await saveDeployment(networkname, { [contractName]: contractAddress });
  }
  return contract;
}

async function main() {
  // 获取部署账户（根据 network 自动切换）
  const [deployer] = await ethers.getSigners();
  const deployerAddress = await deployer.getAddress();
  const networkname = network.name;

  console.log("🚀 当前网络:", networkname);
  console.log("👤 部署账户:", deployerAddress);
  console.log(
    "💰 账户余额:",
    (await deployer.provider.getBalance(deployerAddress)).toString()
  );

  // 部署合约
  let ERC20Address, NFTAddress, eth2usdAddress, erc20usdAddress;
  let ERC20, NFT, ethPriceFeed, erc20PriceFeed;
  if (networkname === "localhost" || networkname === "hardhat") {
    //本地测试网络
    //ERC20代币采用TestERC20
    ERC20Address = isContractDeployed(networkname, "TestERC20");
    ERC20 = await deployContract(networkname, "TestERC20", ERC20Address, [
      deployerAddress,
    ]);
    ERC20Address = ERC20.target.toString();

    //NFT采用TestNFT
    NFTAddress = isContractDeployed(networkname, "TestNFT");
    NFT = await deployContract(networkname, "TestNFT", NFTAddress, [
      deployerAddress,
    ]);
    NFTAddress = NFT.target.toString();

    //喂价器采用测试桩
    //部署ETH预言机
    eth2usdAddress = isContractDeployed(networkname, "ETHAggreagatorV3");
    if (eth2usdAddress) {
      console.log(`⚠️ ETHAggreagatorV3已存在部署：${eth2usdAddress}`);
      ethPriceFeed = await ethers.getContractAt(
        "AggreagatorV3",
        eth2usdAddress
      );
    } else {
      ethPriceFeed = await ethers.deployContract("AggreagatorV3", [8, 1000]);
      await ethPriceFeed.waitForDeployment();
      eth2usdAddress = ethPriceFeed.target.toString();
      console.log("✅ ETHAggreagatorV3合约已部署到:", eth2usdAddress);
      //保存部署信息
      await saveDeployment(networkname, { ETHAggreagatorV3: eth2usdAddress });
    }
    //部署ERC20代币预言机
    erc20usdAddress = isContractDeployed(networkname, "ERC20AggreagatorV3");
    if (erc20usdAddress) {
      console.log(`⚠️ ERC20AggreagatorV3已存在部署：${erc20usdAddress}`);
      erc20PriceFeed = await ethers.getContractAt(
        "AggreagatorV3",
        erc20usdAddress
      );
    } else {
      erc20PriceFeed = await ethers.deployContract("AggreagatorV3", [8, 1]);
      await erc20PriceFeed.waitForDeployment();
      erc20usdAddress = erc20PriceFeed.target.toString();
      console.log("✅ ERC20AggreagatorV3合约已部署到:", erc20usdAddress);
      //保存部署信息
      await saveDeployment(networkname, {
        ERC20AggreagatorV3: erc20usdAddress,
      });
    }
  } else if (networkname === "sepolia") {
    //Sepolia测试网络
    // ERC20代币采用USDC 查询CCIP上代币地址 https://docs.chain.link/ccip/directory/testnet/token/USDC
    ERC20Address = "0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238";
    ERC20 = await ethers.getContractAt("FiatTokenProxy", ERC20Address);

    // NFT采用TestNFT
    NFTAddress = isContractDeployed(networkname, "TestNFT");
    NFT = await deployContract(networkname, "TestNFT", NFTAddress, [
      deployerAddress,
    ]);

    //预言机
    eth2usdAddress = "0x694AA1769357215DE4FAC081bf1f309aDC325306"; //ETH/USD
    erc20usdAddress = "0xA2F78ab2355fe2f984D808B5CeE7FD0A93D5270E"; //USDC/USD
  } else if (networkname === "mainnet") {
    //主网
    // ERC20代币采用USDC 查询CCIP上代币地址https://docs.chain.link/ccip/directory/mainnet/token/USDC
    ERC20Address = "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48";
    ERC20 = await ethers.getContractAt("FiatTokenProxy", ERC20Address);

    //NFT 待定
    NFTAddress = "";

    //预言机
    eth2usdAddress = "0x5f4eC3Df9cbd43714FE2740f5E3616155c5b8419"; //ETH/USD
    erc20usdAddress = "0x8fFfFfd4AfB6115b954Bd326cbe7B4BA576818f6"; //USDC/USD
  } else {
    throw new Error("暂不支持该网络");
  }
  // 确保 ERC20Address 不为 null 或 undefined
  if (!ERC20Address) {
    throw new Error("ERC20Address is not defined");
  }

  //喂价器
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
    //设置ETH和erc20代币喂价器地址
    await pricefeed.setFeedPrice(hre.ethers.ZeroAddress, eth2usdAddress);
    await pricefeed.setFeedPrice(ERC20Address, erc20usdAddress);
  }

  //手续费管理合约
  let feeManagerAddress = isContractDeployed(networkname, "FeeManager");
  let feeManager;
  if (feeManagerAddress) {
    console.log(`⚠️ FeeManager已存在部署：${feeManagerAddress}`);
    feeManager = await ethers.getContractAt("FeeManager", feeManagerAddress);
  } else {
    feeManager = await ethers.deployContract("FeeManager", [
      200,
      deployerAddress,
    ]);
    await feeManager.waitForDeployment();
    feeManagerAddress = feeManager.target.toString();
    console.log("✅ FeeManager合约已部署到:", feeManagerAddress);
    //保存部署信息
    await saveDeployment(networkname, {
      FeeManager: feeManagerAddress,
    });
    //设置手续费阈值费率
    await feeManager.setTieredRate(10000000000000, 800);
    await feeManager.setTieredRate(20000000000000, 500);
    await feeManager.setTieredRate(30000000000000, 300);
  }

  //部署NFT拍卖合约
  let nftAuctionAddress = isContractDeployed(networkname, "NFTAuction");
  const nftAuction = await deployContract(
    networkname,
    "NFTAuction",
    nftAuctionAddress,
    []
  );
  nftAuctionAddress = nftAuction.target.toString();

  //部署工厂合约
  let NFTAuctionFactoryProxyAddress = isContractDeployed(
    networkname,
    "NFTAuctionFactoryProxy"
  );
  let NFTAuctionFactoryProxy;
  if (NFTAuctionFactoryProxyAddress) {
    console.log(
      `⚠️ NFTAuctionFactoryProxy已存在部署：${NFTAuctionFactoryProxyAddress}`
    );
    NFTAuctionFactoryProxy = await ethers.getContractAt(
      "NFTAuctionFactory",
      NFTAuctionFactoryProxyAddress
    );
  } else {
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
    console.log(
      "✅ NFTAuctionFactoryProxy合约已部署到:",
      NFTAuctionFactoryProxyAddress
    );
  }
  await saveDeployment(networkname, {
    NFTAuctionFactoryProxy: NFTAuctionFactoryProxyAddress,
  });
}

// 运行入口
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
