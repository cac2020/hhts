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

## sepolia网络：合约部署与测试步骤
```
0、账户规划：
		Test1：开发人员账户，用于部署、设置初始化参数
		Test2：管理员账户，用于管理合约、接收手续费
		Test3：NFT卖家
		Test4：买家1，使用ETH竞价
		Test5：买家2，使用ERC20竞价

1、部署步骤：
	步骤1、TestERC20 
		（1）开发人员账户（Test1）部署；
		（2）开发人员账户（Test1）转移所有权（transferOwnership）给管理员（Test2）；
		（3）管理员账户（Test2）进行铸币、转账给买家2（Test5）；
		
	步骤2、TestNFT
		（1）开发人员账户（Test1）部署；
		（2）开发人员账户（Test1）转移所有权（transferOwnership）给卖家（Test3）；
		（3）卖家（Test3）铸造NFT；
	
	步骤3、AggreagatorV3（正常情况下，测试、生产环境不需要部署）
		（1）开发人员账户（Test1）部署ETH预言机；
        （2）开发人员账户（Test1）部署ERC20代币预言机；
	
	步骤4、PriceFeed
		（1）开发人员账户（Test1）部署喂价器合约；
		（2）开发人员账户（Test1）获取步骤3中两个预言机合约地址设置到喂价器里；
		（3）如果需要，开发人员账户（Test1）转移所有权给管理员（Test2），之后由管理员（Test2）管理预言机的更新；
		
	步骤5、FeeManager
		（1）开发人员账户（Test1）部署手续费管理器；
		（2）开发人员账户（Test1）设置阈值和费率；
		（3）如果需要，开发人员账户（Test1）转移所有权给管理员（Test2），之后由管理员（Test2）管理手续费率的更新；
		
	步骤6、NFTAuction
		（1）开发人员账户（Test1）部署拍卖合约：
		（2）开发人员账户（Test1）转移所有权（transferOwnership）给卖家（Test3）；
        //（3）卖家（Test3）授权拍卖合约工厂管理NFT；

    步骤7、NFTAuctionFactory
		（1）开发人员账户（Test1）部署拍卖合约工厂,初始化参数：
            （1.1）NFTAuction合约地址；
            （1.2）手续费管理器合约地址；
            （1.3）喂价器合约地址；
		（2）开发人员账户（Test1）转移所有权（transferOwnership）给管理员（Test2）；

2、测试步骤：
	步骤1、卖家创建拍卖：
		（1）卖家（Test3）调用拍卖合约工厂的createAuction函数创建拍卖，设置参数：
            （1.1）NFT合约地址；
            （1.2）NFTid；
            （1.3）起拍价0.01 ETH；
            （1.4）持续时长1小时；
            （1.5）零地址；
        （2）根据（1）中返回的拍卖合约实现地址，卖家（Test3）进行授权（approve）NFT给该拍卖合约；

    步骤2、买家参与竞拍：
        （1）买家1（Test4）使用ETH竞价，出价0.02 ETH；
        （2）买家2（Test5）使用USDC竞价，出价100 USDC；
        （3）买家1（Test4）使用ETH竞价，出价0.03 ETH；
        （4）买家2（Test5）使用USDC竞价，出价150 USDC；
        
    步骤3、等待1小时，结束拍卖：
        （1）卖家（Test3）调用拍卖合约的endAuction函数结束拍卖；
        （2）检查买家1（Test4）是否成功接收NFT，且余额是否正确；
        （3）检查买家2（Test5）是否成功接收USDC，且余额是否正确；
        （4）检查卖家（Test3）是否成功接收ETH，且余额是否正确；
        （5）检查管理员（Test2）是否成功接收手续费，且余额是否正确；

```	