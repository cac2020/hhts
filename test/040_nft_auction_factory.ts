import { expect } from "chai";
import hre, { ethers, upgrades } from "hardhat";
import {
  time,
  loadFixture,
} from "@nomicfoundation/hardhat-toolbox/network-helpers";

import { anyValue } from "@nomicfoundation/hardhat-chai-matchers/withArgs";

describe("NFTAuctionFactory", function () {
  async function deployFixtureNFTAuctionFactory() {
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
    const NFTAuctionFactory = await ethers.getContractFactory(
      "NFTAuctionFactory"
    );
    const NFTAuctionFactoryProxy = await upgrades.deployProxy(
      NFTAuctionFactory,
      [nftAuctionAddress, pricefeedAddress, feeManagerAddress],
      {
        initializer: "initialize",
      }
    );
    await NFTAuctionFactoryProxy.waitForDeployment();
    const NFTAuctionFactoryProxyAddr =
      await NFTAuctionFactoryProxy.getAddress();

    return {
      NFTAuctionFactoryProxy,
      NFTAuctionFactoryProxyAddr,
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

  describe("initialize", function () {
    it("Should set the right parameters", async function () {
      const { nftAuctionAddress, pricefeedAddress, feeManagerAddress } =
        await deployFixtureNFTAuctionFactory();

      //如果构造函数里执行了_disableInitializers()  则不能单独调用initialize()  只能通过升级的方式调用initialize()
      const NFTAuctionFactory = await ethers.getContractFactory(
        "NFTAuctionFactory"
      );
      await expect(
        upgrades.deployProxy(
          NFTAuctionFactory,
          [hre.ethers.ZeroAddress, pricefeedAddress, feeManagerAddress],
          {
            initializer: "initialize",
          }
        )
      ).to.be.revertedWith("Invalid auction");

      await expect(
        upgrades.deployProxy(
          NFTAuctionFactory,
          [nftAuctionAddress, hre.ethers.ZeroAddress, feeManagerAddress],
          {
            initializer: "initialize",
          }
        )
      ).to.be.revertedWith("Invalid price feed");

      await expect(
        upgrades.deployProxy(
          NFTAuctionFactory,
          [nftAuctionAddress, pricefeedAddress, hre.ethers.ZeroAddress],
          {
            initializer: "initialize",
          }
        )
      ).to.be.revertedWith("Invalid fee Manager");
    });

    it("Should return the right parameters", async function () {
      const { nftAuctionAddress, pricefeedAddress, feeManagerAddress } =
        await deployFixtureNFTAuctionFactory();
      const NFTAuctionFactory = await ethers.getContractFactory(
        "NFTAuctionFactory"
      );
      const proxy = await upgrades.deployProxy(
        NFTAuctionFactory,
        [nftAuctionAddress, pricefeedAddress, feeManagerAddress],
        {
          initializer: "initialize",
        }
      );
      await proxy.waitForDeployment();

      expect(await proxy.implementation()).to.equal(nftAuctionAddress);
      expect(await proxy.priceFeed()).to.equal(pricefeedAddress);
      expect(await proxy.feeManager()).to.equal(feeManagerAddress);
    });
  });

  describe("createAuction", function () {
    it("Should emit AuctionCreated event", async function () {
      const { NFTAuctionFactoryProxy, testNFTAddress } =
        await deployFixtureNFTAuctionFactory();

      await expect(
        NFTAuctionFactoryProxy.createAuction(
          testNFTAddress,
          1,
          hre.ethers.parseEther("1"),
          3600,
          hre.ethers.ZeroAddress
        )
      )
        .to.emit(NFTAuctionFactoryProxy, "AuctionCreated")
        .withArgs(anyValue, 1);
    });

    it("Should nextAuctionId add 1", async function () {
      const { NFTAuctionFactoryProxy, testNFTAddress } =
        await deployFixtureNFTAuctionFactory();

      const initialId = await NFTAuctionFactoryProxy.nextAuctionId();
      const auctions1 = await NFTAuctionFactoryProxy.getAuctions();
      expect(initialId).to.equal(0);
      expect(auctions1.length).to.equal(0);
      await NFTAuctionFactoryProxy.createAuction(
        testNFTAddress,
        1,
        hre.ethers.parseEther("1"),
        3600,
        hre.ethers.ZeroAddress
      );
      const nextId = await NFTAuctionFactoryProxy.nextAuctionId();
      expect(nextId).to.equal(initialId + 1n);
      const auctions2 = await NFTAuctionFactoryProxy.getAuctions();
      expect(auctions2.length).to.equal(1);
    });
  });

  describe("getAuction", function () {
    it("Should return the right auction", async function () {
      const { NFTAuctionFactoryProxy, testNFTAddress } =
        await deployFixtureNFTAuctionFactory();
      await NFTAuctionFactoryProxy.createAuction(
        testNFTAddress,
        1,
        hre.ethers.parseEther("1"),
        3600,
        hre.ethers.ZeroAddress
      );
      const auction = await NFTAuctionFactoryProxy.getAuction(1);
      expect(auction).to.be.properAddress;
    });
  });

  describe("getAuctions", function () {
    it("Should return the right auctions", async function () {
      const { NFTAuctionFactoryProxy, testNFTAddress } =
        await deployFixtureNFTAuctionFactory();
      await NFTAuctionFactoryProxy.createAuction(
        testNFTAddress,
        1,
        hre.ethers.parseEther("1"),
        3600,
        hre.ethers.ZeroAddress
      );
      const auctions = await NFTAuctionFactoryProxy.getAuctions();
      expect(auctions.length).to.equal(1);
      expect(auctions[0]).to.be.properAddress;
    });
  });
});
