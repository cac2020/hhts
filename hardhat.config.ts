import { HardhatUserConfig, vars } from "hardhat/config";
import "@nomicfoundation/hardhat-toolbox";
import "@openzeppelin/hardhat-upgrades";

const INFURA_API_KEY = vars.get("INFURA_API_KEY");
const INFURA_PRIVATE_KEY = vars.get("INFURA_PRIVATE_KEY");

const config: HardhatUserConfig = {
  solidity: "0.8.28",
  defaultNetwork: "localhost",
  networks: { 
    hardhat: {
      chainId: 31337,
      blockGasLimit: 300000000 // Increase block gas limit
    },
    localhost: {
      url: "http://127.0.0.1:8545",
      chainId: 31337,
    },
    sepolia: {
      url: `https://sepolia.infura.io/v3/${INFURA_API_KEY}`,
      accounts: [INFURA_PRIVATE_KEY],
      chainId: 11155111,
    }
  },
  paths: {
    sources: "./contracts",
    tests: "./test",
    cache: "./cache",
    artifacts: "./artifacts"
  },
  mocha: {
    timeout: 40000
  } 

};

export default config;