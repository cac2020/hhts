import { expect } from "chai";
import hre, { ethers, upgrades } from "hardhat";
import {
  time,
  loadFixture,
} from "@nomicfoundation/hardhat-toolbox/network-helpers";

import { anyValue } from "@nomicfoundation/hardhat-chai-matchers/withArgs";

describe("NFTAuctionFactoryV2", function () {
  async function deployFixtureNFTAuctionFactoryV2() {
    const [owner, receiver, seller, bidder1, bidder2] =
      await hre.ethers.getSigners();
    const blockTimestamp = await time.latest();
    //拍卖合约
    const nftAuction = await hre.ethers.deployContract("NFTAuction");
    const nftAuctionAddress = await nftAuction.getAddress();

    //待拍卖NFT
    const testNFT = await hre.ethers.deployContract("TestNFT", [owner.address]);
    const testNFTAddress = await testNFT.getAddress();
    //铸造NFT并转移到拍卖合约
    await testNFT.connect(owner).safeMint(seller.address);
    //如果卖家调用结束合约  不需要转移 只需要给拍卖合约授权 结束时 拍卖合约从卖家转给买家  不需要拍卖合约做中转
    await testNFT.connect(seller).approve(nftAuctionAddress, 1);

    //erc20代币
    const testERC20 = await hre.ethers.deployContract("TestERC20", [
      owner.address,
    ]);
    const testERC20Address = await testERC20.getAddress();
    //铸币 并转移给出价人2
    await testERC20
      .connect(owner)
      .mint(bidder2.address, 10000000000000000000000n);

    //部署ETH预言机
    const ethPriceFeed = await hre.ethers.deployContract(
      "AggreagatorV3",
      [8, 1000]
    );
    const ethPriceFeedAddr = await ethPriceFeed.getAddress();
    //部署ERC20代币预言机
    const erc20PriceFeed = await hre.ethers.deployContract(
      "AggreagatorV3",
      [8, 1]
    );
    const erc20PriceFeedAddr = await erc20PriceFeed.getAddress();
    //部署价格喂价器合约
    const pricefeed = await hre.ethers.deployContract("PriceFeed");
    const pricefeedAddress = await pricefeed.getAddress();
    //设置ETH和erc20代币喂价器地址
    await pricefeed.setFeedPrice(hre.ethers.ZeroAddress, ethPriceFeedAddr);
    await pricefeed.setFeedPrice(testERC20Address, erc20PriceFeedAddr);

    //手续费管理合约
    const feeManager = await hre.ethers.deployContract("FeeManager", [
      200,
      owner.address,
    ]);
    const feeManagerAddress = await feeManager.getAddress();
    await feeManager.setTieredRate(10000000000000, 800);
    await feeManager.setTieredRate(20000000000000, 500);
    await feeManager.setTieredRate(30000000000000, 300);

    //部署拍卖合约工厂
    const NFTAuctionFactoryV2 = await ethers.getContractFactory(
      "NFTAuctionFactoryV2"
    );
    const NFTAuctionFactoryV2Proxy = await upgrades.deployProxy(
      NFTAuctionFactoryV2,
      [nftAuctionAddress, pricefeedAddress, feeManagerAddress],
      {
        initializer: "initialize",
      }
    );
    await NFTAuctionFactoryV2Proxy.waitForDeployment();
    const NFTAuctionFactoryV2ProxyAddr =
      await NFTAuctionFactoryV2Proxy.getAddress();

    return {
      NFTAuctionFactoryV2Proxy,
      NFTAuctionFactoryV2ProxyAddr,
      nftAuction,
      nftAuctionAddress,
      testNFT,
      testNFTAddress,
      testERC20,
      testERC20Address,
      pricefeedAddress,
      feeManagerAddress,
      blockTimestamp,
      owner,
      receiver,
      seller,
      bidder1,
      bidder2,
    };
  }

  describe("Deployment", function () {
    it("Should return Hello, World!", async function () {
      const { NFTAuctionFactoryV2Proxy } = await loadFixture(
        deployFixtureNFTAuctionFactoryV2
      );
      expect(await NFTAuctionFactoryV2Proxy.sayHello()).to.equal(
        "Hello, World!"
      );
    });
  });
});
