# NFT 合约拍卖市场
## 项目结构

``` hhts
├── README.md #项目说明文档
├── contracts #智能合约文件
├── coverage #测试覆盖率报告
├── coverage.json   #测试覆盖率报告
├── hardhat.config.ts #配置文件
├── package.json #项目依赖包
├── script #部署脚本
├────── deployed.json #合约部署地址
├── test #测试文件
├── tsconfig.json #ts配置文件
├── typechain-types #智能合约类型定义
└── yarn.lock #yarn依赖锁文件
```

## 功能说明
本项目实现了一个NFT拍卖市场功能，NFT卖家可以在市场上创建拍卖，多个买家可以使用ETH和ERC20代币（USDC）参与竞价，超过1小时候，卖家可以结束合约，同时转移NFT给最高出价人并收取竞价金额，同时拍卖管理员按照最高竞价的阈值费率收取手续费。

## 部署步骤
```
0、版本：hardhat2.26.3 + TS类型项目
1、本项目使用yarn包管理器，git clone到本地后 执行 yarn install 安装依赖 
2、执行 yarn hardhat node 启动本地测试环境
3、执行 yarn hardhat test --network localhost 测试合约
4、执行 yarn hardhat run scripts/010_deploy.ts --network localhost 部署合约
5、执行 yarn hardhat run scripts/010_update_deploy.ts --network localhost 部署升级合约
```
