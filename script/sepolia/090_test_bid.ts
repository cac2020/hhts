import { ethers, network } from "hardhat";
import { isContractDeployed, askQuestion } from "./utils";
import { NFTAuctionFactory__factory } from "../../typechain-types";

async function main() {
  const networkname = network.name;
  const [, admin, seller, bidder1, bidder2] = await ethers.getSigners();
  const adminAddress = await admin.getAddress();
  const sellerAddress = await seller.getAddress();
  const bidder1Address = await bidder1.getAddress();
  const bidder2Address = await bidder2.getAddress();

  console.log("🚀 当前网络:", networkname);
  console.log(
    "👤 管理员账户:",
    adminAddress,
    "💰 账户余额:",
    (await admin.provider.getBalance(adminAddress)).toString()
  );
  console.log(
    "👤 卖家账户:",
    sellerAddress,
    "💰 账户余额:",
    (await seller.provider.getBalance(sellerAddress)).toString()
  );
  console.log(
    "👤 买家1账户:",
    bidder1Address,
    "💰 账户余额:",
    (await bidder1.provider.getBalance(bidder1Address)).toString()
  );
  console.log(
    "👤 买家2账户:",
    bidder2Address,
    "💰 账户余额:",
    (await bidder2.provider.getBalance(bidder2Address)).toString()
  );

  //加载TestNFT合约
  let TestNFTAddress = isContractDeployed(networkname, "TestNFT");
  if (!TestNFTAddress) {
    throw new Error("TestNFT合约未部署，请先部署");
  }
  const TestNFT = await ethers.getContractAt("TestNFT", TestNFTAddress);
  //加载TestERC20合约
  let testERC20Address = isContractDeployed(networkname, "TestERC20");
  if (!testERC20Address) {
    throw new Error("TestERC20合约未部署，请先部署");
  }
  const testERC20 = await ethers.getContractAt("TestERC20", testERC20Address);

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
  const auctionId = await askQuestion("请输入要测试的拍卖auctionId: ");
  if (!auctionId || !/^[1-9]\d*$/.test(auctionId)) {
    throw new Error("auctionId 不能为空且必须是正整数");
  }
  let auctionAddress = await NFTAuctionFactoryProxy.getAuction(auctionId);
  if (auctionAddress === ethers.ZeroAddress) {
    throw new Error("auctionId=" + auctionId + " 的拍卖未创建，请先创建");
  }
  console.log(
    "✅ 获取 auctionId=" + auctionId + " 的拍卖地址:",
    auctionAddress
  );
  const NFTAuction = await ethers.getContractAt("NFTAuction", auctionAddress);

  //（1）卖家（Test3）进行授权（approve）NFT给该拍卖合约；
  let answer = await askQuestion("卖家账户授权NFT给拍卖合约？(y/n): ");
  if (answer.toLowerCase() === "y") {
    //单独授权
    //await TestNFT.connect(seller).approve(auctionAddress, 1);
    //授权全部NFT
    const tx = await TestNFT.connect(seller).setApprovalForAll(
      auctionAddress,
      true
    );
    console.log("🚀 NFT授权交易已发送，等待确认...交易哈希:", tx.hash);
    const receipt = await tx.wait();
    console.log("🚀 NFT授权交易已确认，区块号:", receipt?.blockNumber);
    // 授权验证
    const isApproved = await TestNFT.isApprovedForAll(
      sellerAddress,
      auctionAddress
    );
    //const approvedAddress = await TestNFT.getApproved(auctionId);
    if (isApproved) {
      console.log("✅ NFT授权成功");
    } else {
      console.log("❌ NFT未正确授权给拍卖合约");
    }
  }
  //（2.1）买家1（Test4）使用ETH竞价，出价0.02 ETH；
  let highestBidder;
  let highestBid;
  answer = await askQuestion("买家1账户是否竞价？(y/n): ");
  if (answer.toLowerCase() === "y") {
    let eth_amount = await askQuestion("请输入买家1竞价金额（ETH）: ");
    if (!eth_amount || !/^\d+\.\d{2}$/.test(eth_amount)) {
      throw new Error(
        "竞价金额不能为空且必须是带有两位小数的数字格式（如 0.02）"
      );
    }
    const tx = await NFTAuction.connect(bidder1).bid(0, ethers.ZeroAddress, {
      value: ethers.parseEther(eth_amount),
    });
    console.log("🚀 买家1竞价交易已发送，等待确认...交易哈希:", tx.hash);
    const receipt = await tx.wait();
    console.log("🚀 买家1竞价交易已确认，区块号:", receipt?.blockNumber);

    highestBidder = await NFTAuction.highestBidder();
    highestBid = await NFTAuction.highestBid();
    console.log("✅ 最高价账户:", highestBidder, "最高价：", highestBid);
  }

  //（2.2）买家2（Test5）使用erc20代币竞价；
  answer = await askQuestion("买家2账户是否竞价？(y/n): ");
  if (answer.toLowerCase() === "y") {
    let erc20_amount = await askQuestion("请输入买家2竞价金额（ERC20代币）: ");
    if (!erc20_amount || !/^\d+$/.test(erc20_amount)) {
      throw new Error("竞价金额不能为空且必须是正整数");
    }
    //检查余额和授权
    const bidder2Balance = await testERC20.balanceOf(bidder2Address);
    console.log("✅ 买家2 ERC20余额:", bidder2Balance);
    //先授权后竞价
    const tx = await testERC20
      .connect(bidder2)
      .approve(auctionAddress, ethers.parseUnits(erc20_amount, 18));
    console.log("🚀 ERC20代币授权交易已发送，等待确认...交易哈希:", tx.hash);
    const receipt = await tx.wait();
    console.log("🚀 ERC20代币授权交易已确认，区块号:", receipt?.blockNumber);

    //检查授权额度
    const allowance = await testERC20.allowance(bidder2Address, auctionAddress);
    console.log(
      "✅ ERC20代币授权成功，授权给" +
        auctionAddress +
        "，授权额度：" +
        allowance
    );
    const bidtx = await NFTAuction.connect(bidder2).bid(
      ethers.parseUnits(erc20_amount, 18),
      testERC20Address
    );
    console.log("🚀 买家2竞价交易已发送，等待确认...交易哈希:", bidtx.hash);
    const bidreceipt = await bidtx.wait();
    console.log("🚀 买家2竞价交易已确认，区块号:", bidreceipt?.blockNumber);

    highestBidder = await NFTAuction.highestBidder();
    highestBid = await NFTAuction.highestBid();
    console.log("✅ 最高价账户:", highestBidder, "最高价：", highestBid);
  }

  //（3）卖家（Test3）调用拍卖合约的endAuction函数结束拍卖；
  answer = await askQuestion("是否结束拍卖？(y/n): ");
  if (answer.toLowerCase() === "y") {
    highestBidder = await NFTAuction.highestBidder();
    highestBid = await NFTAuction.highestBid();
    console.log("✅ 最高价账户:", highestBidder, "最高价：", highestBid);

    const end = await NFTAuction.ended();
    console.log("✅ 拍卖是否已结束:", end);
    if (end) {
      throw new Error("拍卖状态已结束");
    }
    const endTime =
      (await NFTAuction.startTime()) + (await NFTAuction.duration());
    console.log("✅ 拍卖结束时间:", endTime);
    const currentTime = Math.floor(Date.now() / 1000); // 转换为秒
    if (endTime < currentTime) {
      throw new Error("拍卖时间已到，拍卖结束");
    }

    const tx = await NFTAuction.connect(seller).endAuction();
    console.log("🚀 拍卖结束交易已发送，等待确认...交易哈希:", tx.hash);
    const receipt = await tx.wait();
    console.log("🚀 拍卖结束交易已确认，区块号:", receipt?.blockNumber);
    console.log("✅ 拍卖结束");
  }
  //校验结果
  const tokenId = await NFTAuction.tokenId();
  if (highestBidder === bidder1Address) {
    //买家1出价最高
    //（4）检查买家1（Test4）是否成功接收NFT，且余额是否正确；
    const bidder1Balance = await bidder1.provider.getBalance(bidder1Address);
    await TestNFT.ownerOf(tokenId).then((owner) => {
      if (owner === bidder1Address) {
        console.log("✅ 买家1接收NFT成功,ETH余额:", bidder1Balance);
      } else {
        throw new Error("买家1接收NFT失败");
      }
    });

    //（5）检查卖家（Test3）是否成功接收ETH，且余额是否正确；
    const sellerBalance = await seller.provider.getBalance(sellerAddress);
    console.log("✅ 卖家ETH余额:", sellerBalance);

    //（6）检查管理员（Test2）是否成功接收手续费，且余额是否正确；
    const adminBalance = await admin.provider.getBalance(adminAddress);
    console.log("✅ 管理员ERC20余额:", adminBalance);
  } else if (highestBidder === bidder2Address) {
    //买家2出价最高
    //（4）检查买家2（Test5）是否成功接收NFT，且余额是否正确；
    const bidder2Balance = await testERC20.balanceOf(bidder2Address);
    await TestNFT.ownerOf(tokenId).then((owner) => {
      if (owner === bidder2Address) {
        console.log("✅ 买家2接收NFT成功,ERC20余额:", bidder2Balance);
      } else {
        throw new Error("买家2接收NFT失败");
      }
    });
    //（5）检查卖家（Test3）是否成功接收ERC20代币，且余额是否正确；
    const sellerBalance = await testERC20.balanceOf(sellerAddress);
    console.log("✅ 卖家ERC20余额:", sellerBalance);

    //（6）检查管理员（Test2）是否成功接收手续费，且余额是否正确；
    const adminBalance = await testERC20.balanceOf(adminAddress);
    console.log("✅ 管理员ERC20余额:", adminBalance);
  } else {
    throw new Error("没有买家参与竞价");
  }

  console.log("\n✅ tokenId=1的拍卖竞价测试...完成");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
