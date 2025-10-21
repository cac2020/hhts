import hre, { ethers } from "hardhat";
import fs from "fs";
import path from "path";
import * as readline from "readline";

// 部署信息文件路径
const DEPLOY_FILE = path.join(__dirname, "./deployed.json");

/**
 * 保存部署信息到文件
 * @param networkName 网络名称，用作部署信息的键名
 * @param address 部署地址，要保存的合约地址
 */
export async function saveDeployment(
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
export function isContractDeployed(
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
export async function deployContract(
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
    //部署合约 等待交易确认
    /*const deploymentReceipt =*/ await contract.waitForDeployment();
    contractAddress = contract.target.toString();
    console.log("✅ " + contractName + "合约已部署到:", contractAddress);

    // const txHash = deploymentReceipt.hash;
    // const blockNumber = deploymentReceipt.blockNumber;
    // console.log("📄 部署交易哈希:", txHash);
    // console.log("🔢 确认区块号:", blockNumber);
    //保存部署信息
    await saveDeployment(networkname, { [contractName]: contractAddress });
  }
  return contract;
}

// 封装一个等待用户输入的函数
export function askQuestion(query: string): Promise<string> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  return new Promise((resolve) =>
    rl.question(query, (ans) => {
      rl.close();
      resolve(ans);
    })
  );
}
