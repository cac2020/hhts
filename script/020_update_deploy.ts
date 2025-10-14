import hre, { ethers, network, upgrades } from "hardhat";
import fs from "fs";
import path from "path";

// 部署信息文件路径
const DEPLOY_FILE = path.join(__dirname, "./deployed.json");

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
  let NFTAuctionFactoryProxyAddress = isContractDeployed(
    networkname,
    "NFTAuctionFactoryProxy"
  );
  if (!NFTAuctionFactoryProxyAddress) {
    console.error("❌ 未找到 NFTAuctionFactoryProxy 合约地址");
    return;
  }
  console.log(
    "✅ NFTAuctionFactoryProxy合约已部署到:",
    NFTAuctionFactoryProxyAddress
  );

  //合约v2
  const NFTAuctionFactoryV2 = await ethers.getContractFactory(
    "NFTAuctionFactoryV2"
  );
  //升级代理合约
  const nftAuctionFactoryProxy = await upgrades.upgradeProxy(
    NFTAuctionFactoryProxyAddress,
    NFTAuctionFactoryV2,
    {
      kind: "uups", //默认是transparent
    }
  );
  const NFTAuctionFactoryProxyAddressV2 =
    await nftAuctionFactoryProxy.getAddress();

  console.log(
    "✅ NFTAuctionFactoryProxy升级代理合约已部署到:",
    NFTAuctionFactoryProxyAddressV2
  );
  await saveDeployment(networkname, {
    NFTAuctionFactoryProxy: NFTAuctionFactoryProxyAddressV2,
  });
}

// 运行入口
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
