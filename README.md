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
    执行脚本：hh run ./script/sepolia/010_deploy_test_erc20.ts --network sepolia
		
	步骤2、TestNFT
		（1）开发人员账户（Test1）部署；
		（2）开发人员账户（Test1）转移所有权（transferOwnership）给卖家（Test3）；
		（3）卖家（Test3）铸造NFT；
    执行脚本：hh run ./script/sepolia/020_deploy_test_nft.ts --network sepolia
	
	步骤3、AggreagatorV3（正常情况下，测试、生产环境不需要部署）
		（1）开发人员账户（Test1）部署ETH预言机；
        （2）开发人员账户（Test1）部署ERC20代币预言机；
	执行脚本：hh run ./script/sepolia/030_deploy_aggreagatorv3.ts --network sepolia

	步骤4、PriceFeed
		（1）开发人员账户（Test1）部署喂价器合约；
		（2）开发人员账户（Test1）获取步骤3中两个预言机合约地址设置到喂价器里；
		（3）如果需要，开发人员账户（Test1）转移所有权给管理员（Test2），之后由管理员（Test2）管理预言机的更新；
	执行脚本：hh run ./script/sepolia/040_deploy_price_feed.ts --network sepolia

	步骤5、FeeManager
		（1）开发人员账户（Test1）部署手续费管理器；
		（2）开发人员账户（Test1）设置阈值和费率；
		（3）如果需要，开发人员账户（Test1）转移所有权给管理员（Test2），之后由管理员（Test2）管理手续费率的更新；
	执行脚本：hh run ./script/sepolia/050_deploy_fee_manager.ts --network sepolia

	步骤6、NFTAuction
		（1）开发人员账户（Test1）部署拍卖合约：
        注意：NFTAuction没有继承@openzeppelin/contracts/access/Ownable.sol，本身也没有所有权的业务场景，仅作为克隆体模板使用
    执行脚本：hh run ./script/sepolia/060_deploy_nft_auction.ts --network sepolia

    步骤7、NFTAuctionFactory
		（1）开发人员账户（Test1）部署拍卖合约工厂,初始化参数：
            （1.1）NFTAuction合约地址；
            （1.2）手续费管理器合约地址；
            （1.3）喂价器合约地址；
		（2）开发人员账户（Test1）转移所有权（transferOwnership）给管理员（Test2）；
    执行脚本：hh run ./script/sepolia/070_deploy_nft_auction_factory.ts --network sepolia

2、测试步骤：
	步骤1、卖家创建拍卖：
		（1）卖家（Test3）调用拍卖合约工厂的createAuction函数创建拍卖，设置参数：
            （1.1）NFT合约地址；
            （1.2）NFTid；
            （1.3）起拍价0.01 ETH；
            （1.4）持续时长1小时；
            （1.5）零地址；
    执行脚本：hh run ./script/sepolia/080_test_create_auction.ts --network sepolia
    
    步骤2、买家参与竞拍：
        （1）根据（1）中返回的拍卖合约实现地址，卖家（Test3）进行授权（approve）NFT给该拍卖合约；
        （2）买家竞价 
            （2.1）买家1（Test4）使用ETH竞价，出价 ETH；(示例：0.01 * 10**18 * 1000 / 10**18  = 10 USD)
            （2.2）买家2（Test5）使用USDC竞价，出价erc20代币；(示例20 * 10**18n * 1 / 10**18 = 20 USD)（注意：竞价前要先授权 授权数量等于竞价数量）
            出价方案：起始价：0.01ETH 买家1：0.02ETH 买家2：30 * 10**18 ERC20代币 买家2胜出 20 < 30
            出价方案2：起始价：0.01ETH 买家1：0.02ETH 买家2：不出价 买家1胜出 20 
        （3）卖家（Test3）调用拍卖合约的endAuction函数结束拍卖；
        （4）检查买家1（Test4）或者 买家2（Test5）是否成功接收NFT，且余额是否正确；
        （5）检查卖家（Test3）是否成功接收ETH或者ERC20代币，且余额是否正确；
        （6）检查管理员（Test2）是否成功接收手续费，且余额是否正确；
    执行脚本：hh run ./script/sepolia/090_test_bid.ts --network sepolia
```	

3、测试问题记录
（1）hardhat本地网络和sepolia网络执行速度有差异  对于改变状态的交易要加 await tx.wait() 等待交易完成
（2）hh run xxx.ts 交易报错信息不明朗的情况下可以通过hh console执行查看  可以展现详细的报错原因：
```
wjy@wjy:~/sol/hhts$ hh run ./script/sepolia/090_test_bid.ts --network sepolia
🚀 当前网络: sepolia
👤 管理员账户: 0xa30c6366ff2ED4C4Be26575C0692603EE3AF68ED 💰 账户余额: 1649878270822273096
👤 卖家账户: 0x5924Cc2947841388E507b4668f118583FfaDa17d 💰 账户余额: 2099329062567434548
👤 买家1账户: 0xf4fb0F3dc96642bB5541F64b661f4B23CeF8f34F 💰 账户余额: 1459776960202718622
👤 买家2账户: 0x4C62E13f59690d6fE43Df8131336c7B34e7C06fa 💰 账户余额: 999999734245559882
请输入要测试的拍卖auctionId: 2
✅ 获取 auctionId=2 的拍卖地址: 0x3d12E380c4820EFD4efe7d0a1c30F6cb0b214088
卖家账户授权NFT给拍卖合约？(y/n): n
买家1账户是否竞价？(y/n): n
买家2账户是否竞价？(y/n): n
是否结束拍卖？(y/n): y
✅ 最高价账户: 0xf4fb0F3dc96642bB5541F64b661f4B23CeF8f34F 最高价： 20000000000000000n
✅ 拍卖是否已结束: false
✅ 拍卖结束时间: 1760412540n
ProviderError: execution reverted
    at HttpProvider.request (/home/wjy/sol/hhts/node_modules/hardhat/src/internal/core/providers/http.ts:116:21)
    at processTicksAndRejections (node:internal/process/task_queues:95:5)
    at async HardhatEthersProvider.estimateGas (/home/wjy/sol/hhts/node_modules/@nomicfoundation/hardhat-ethers/src/internal/hardhat-ethers-provider.ts:246:27)
    at async /home/wjy/sol/hhts/node_modules/@nomicfoundation/hardhat-ethers/src/signers.ts:335:35
    at async Promise.all (index 0)
    at async HardhatEthersSigner._sendUncheckedTransaction (/home/wjy/sol/hhts/node_modules/@nomicfoundation/hardhat-ethers/src/signers.ts:356:7)
    at async HardhatEthersSigner.sendTransaction (/home/wjy/sol/hhts/node_modules/@nomicfoundation/hardhat-ethers/src/signers.ts:181:18)
    at async send (/home/wjy/sol/hhts/node_modules/ethers/src.ts/contract/contract.ts:313:20)
    at async Proxy.endAuction (/home/wjy/sol/hhts/node_modules/ethers/src.ts/contract/contract.ts:352:16)
    at async main (/home/wjy/sol/hhts/script/sepolia/090_test_bid.ts:186:16)

    （3）部署可升级合约时（deployProxy / upgradeProxy）要指定kind=uup还是transparent 这会影响verify 合约验证
    对于 uups 则只需要验证其实现合约
```