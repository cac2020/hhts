import { expect } from "chai";
import hre, { ethers } from "hardhat";
import {
  time,
  loadFixture,
} from "@nomicfoundation/hardhat-toolbox/network-helpers";

import { anyValue } from "@nomicfoundation/hardhat-chai-matchers/withArgs";

describe("NFT Auction", function () {
  async function deployNftAuctionFixture() {
    //部署合约人、接收人、nft卖家、出价人1（用于ETH出价）、出价人2（用于ERC20代币出价）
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

    return {
      nftAuction,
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
    it("should set the correct initialize param", async function () {
      const { nftAuction, testNFTAddress, pricefeedAddress, seller } =
        await loadFixture(deployNftAuctionFixture);
      await expect(
        nftAuction.initialize(
          ethers.ZeroAddress,
          1,
          ethers.ZeroAddress,
          0,
          0,
          0,
          ethers.ZeroAddress,
          ethers.ZeroAddress,
          ethers.ZeroAddress
        )
      ).to.be.revertedWith("Invalid seller");
      await expect(
        nftAuction.initialize(
          seller.address,
          0,
          ethers.ZeroAddress,
          0,
          0,
          0,
          ethers.ZeroAddress,
          ethers.ZeroAddress,
          ethers.ZeroAddress
        )
      ).to.be.revertedWith("Invalid auctionId");
      await expect(
        nftAuction.initialize(
          seller.address,
          1,
          ethers.ZeroAddress,
          0,
          0,
          0,
          ethers.ZeroAddress,
          ethers.ZeroAddress,
          ethers.ZeroAddress
        )
      ).to.be.revertedWith("Invalid NFT contract");
      await expect(
        nftAuction.initialize(
          seller.address,
          1,
          testNFTAddress,
          0,
          0,
          0,
          ethers.ZeroAddress,
          ethers.ZeroAddress,
          ethers.ZeroAddress
        )
      ).to.be.revertedWith("Invalid start price");
      await expect(
        nftAuction.initialize(
          seller.address,
          1,
          testNFTAddress,
          1,
          1,
          0,
          ethers.ZeroAddress,
          ethers.ZeroAddress,
          ethers.ZeroAddress
        )
      ).to.be.revertedWith("Invalid duration");

      await expect(
        nftAuction.initialize(
          seller.address,
          1,
          testNFTAddress,
          1,
          1,
          3600,
          ethers.ZeroAddress,
          ethers.ZeroAddress,
          ethers.ZeroAddress
        )
      ).to.be.revertedWith("Invalid priceFeed");
      await expect(
        nftAuction.initialize(
          seller.address,
          1,
          testNFTAddress,
          1,
          1,
          3600,
          ethers.ZeroAddress,
          pricefeedAddress,
          ethers.ZeroAddress
        )
      ).to.be.revertedWith("Invalid feeManager");
    });
  });

  describe("bid", function () {
    it("should allow bid when auction is not ended", async function () {
      const {
        nftAuction,
        testNFTAddress,
        pricefeedAddress,
        feeManagerAddress,
        seller,
        bidder1,
      } = await loadFixture(deployNftAuctionFixture);
      await nftAuction.initialize(
        seller.address,
        1,
        testNFTAddress,
        1,
        1,
        3600,
        ethers.ZeroAddress,
        pricefeedAddress,
        feeManagerAddress
      );

      // 确保拍卖未结束
      expect(await nftAuction.ended()).to.equal(false);

      // 先结束拍卖（具体方法取决于您的合约实现）
      await nftAuction.connect(seller).endAuction(); // 假设有这样的方法

      // 验证拍卖已结束
      expect(await nftAuction.ended()).to.equal(true);

      // 尝试执行被禁止的操作，应该失败
      const bidAmount = ethers.parseEther("2");
      await expect(
        nftAuction
          .connect(bidder1)
          .bid(0, ethers.ZeroAddress, { value: bidAmount })
      ).to.be.revertedWith("Auction is already ended");
    });

    it("should allow bid when auction is not out of time", async function () {
      const {
        nftAuction,
        testNFTAddress,
        pricefeedAddress,
        feeManagerAddress,
        seller,
      } = await loadFixture(deployNftAuctionFixture);
      await nftAuction.initialize(
        seller.address,
        1,
        testNFTAddress,
        1,
        1,
        3600,
        ethers.ZeroAddress,
        pricefeedAddress,
        feeManagerAddress
      );

      await time.increase(3600);
      const bidAmount = ethers.parseEther("2");
      await expect(
        nftAuction.bid(0, ethers.ZeroAddress, { value: bidAmount })
      ).to.be.revertedWith("Auction is out of time");
    });

    it("should set positive amount when bid with ERC20", async function () {
      const {
        nftAuction,
        testNFTAddress,
        testERC20Address,
        pricefeedAddress,
        feeManagerAddress,
        seller,
        bidder2,
      } = await loadFixture(deployNftAuctionFixture);
      await nftAuction.initialize(
        seller.address,
        1,
        testNFTAddress,
        1,
        1,
        3600,
        ethers.ZeroAddress,
        pricefeedAddress,
        feeManagerAddress
      );
      await expect(
        nftAuction.connect(bidder2).bid(0, testERC20Address)
      ).to.be.revertedWith("Amount must be greater than 0");
    });

    it("Bid must be higher than highest bid and start price", async function () {
      const {
        nftAuction,
        testNFTAddress,
        pricefeedAddress,
        testERC20Address,
        feeManagerAddress,
        seller,
        bidder1,
        bidder2,
      } = await loadFixture(deployNftAuctionFixture);
      await nftAuction.initialize(
        seller.address,
        1,
        testNFTAddress,
        1,
        ethers.parseEther("1"),
        3600,
        ethers.ZeroAddress,
        pricefeedAddress,
        feeManagerAddress
      );
      //ETH出价 小于起始价
      //0.5 * 10**18 * 1000 / 10**8 = 5000000000000
      await expect(
        nftAuction
          .connect(bidder1)
          .bid(0, ethers.ZeroAddress, { value: ethers.parseEther("1") })
      ).to.be.revertedWith(
        "Bid must be higher than highest bid and start price"
      );

      //ERC20出价 等于最高价 注意不能漏掉await方法
      await nftAuction
        .connect(bidder1)
        .bid(0, ethers.ZeroAddress, { value: ethers.parseEther("2") }); //20000000000000
      // 2000_000_000_000_000_000_000n * 1 / 10**8 = 20000000000000
      await expect(
        nftAuction
          .connect(bidder2)
          .bid(2000_000_000_000_000_000_000n, testERC20Address)
      ).to.be.revertedWith(
        "Bid must be higher than highest bid and start price"
      );
    });

    it("should revert Transfer token failed", async function () {
      //erc20代币竞价前要对拍卖合约进行转账数量授权
      const {
        nftAuction,
        testNFTAddress,
        pricefeedAddress,
        testERC20,
        testERC20Address,
        feeManagerAddress,
        seller,
        bidder2,
      } = await loadFixture(deployNftAuctionFixture);
      const nftAuctionAddress = await nftAuction.getAddress();
      await nftAuction.initialize(
        seller.address,
        1,
        testNFTAddress,
        1,
        ethers.parseEther("1"),
        3600,
        ethers.ZeroAddress,
        pricefeedAddress,
        feeManagerAddress
      );

      await expect(
        nftAuction
          .connect(bidder2)
          .bid(3000_000_000_000_000_000_000n, testERC20Address)
      )
        .to.be.revertedWithCustomError(testERC20, "ERC20InsufficientAllowance")
        .withArgs(nftAuctionAddress, 0, 3000_000_000_000_000_000_000n);
    });

    it("should emit event", async function () {
      const {
        nftAuction,
        testNFTAddress,
        pricefeedAddress,
        feeManagerAddress,
        seller,
        bidder1,
        bidder2,
      } = await loadFixture(deployNftAuctionFixture);
      await nftAuction.initialize(
        seller.address,
        1,
        testNFTAddress,
        1,
        ethers.parseEther("1"),
        3600,
        ethers.ZeroAddress,
        pricefeedAddress,
        feeManagerAddress
      );
      await expect(
        nftAuction
          .connect(bidder1)
          .bid(0, ethers.ZeroAddress, { value: ethers.parseEther("2") })
      )
        .to.emit(nftAuction, "BidPlaced")
        .withArgs(bidder1.address, ethers.parseEther("2"), anyValue);
      await expect(
        nftAuction
          .connect(bidder1)
          .bid(0, ethers.ZeroAddress, { value: ethers.parseEther("3") })
      )
        .to.emit(nftAuction, "FundsRefunded")
        .withArgs(bidder1.address, ethers.parseEther("2"));
    });

    it("should reduce token after bid", async function () {
      //买家竞价后 代币减少 合约代币增加
      const {
        nftAuction,
        testNFTAddress,
        testERC20,
        pricefeedAddress,
        testERC20Address,
        feeManagerAddress,
        seller,
        bidder1,
        bidder2,
      } = await loadFixture(deployNftAuctionFixture);
      const nftAuctionAddress = await nftAuction.getAddress();
      await nftAuction.initialize(
        seller.address,
        1,
        testNFTAddress,
        1,
        ethers.parseEther("1"),
        3600,
        ethers.ZeroAddress,
        pricefeedAddress,
        feeManagerAddress
      );

      //1.买家1竞价2 ETH
      // 获取拍卖前买家1余额
      const bidder1BalanceBefore1 = await ethers.provider.getBalance(
        bidder1.address
      );
      // 获取拍卖前拍卖合约余额
      const nftAuctionBalanceBefore1 = await ethers.provider.getBalance(
        nftAuctionAddress
      );
      // 拍卖开始 买家1 竞价 2 ETH
      await nftAuction
        .connect(bidder1)
        .bid(0, ethers.ZeroAddress, { value: ethers.parseEther("2") });
      //查询买家1 竞价后 账户余额
      const bidder1BalanceAfter1 = await ethers.provider.getBalance(
        bidder1.address
      );
      expect(bidder1BalanceBefore1 - bidder1BalanceAfter1).to.gt(
        ethers.parseEther("2")
      );
      //拍卖合约增加 2 ETH
      expect(await ethers.provider.getBalance(nftAuctionAddress)).to.equal(
        nftAuctionBalanceBefore1 + ethers.parseEther("2")
      );

      //2.买家2竞价 3000_000_000_000_000_000_000n ERC20代币
      // 查询买家1余额
      const bidder1BalanceBefore2 = await ethers.provider.getBalance(
        bidder1.address
      );
      //查询买家2ERC20代币余额
      const bidder2BalanceBefore1 = await testERC20.balanceOf(bidder2.address);
      //买家2使用ERC20代表竞价
      //授权拍卖合约可以转移bidder2的ERC20代币
      await testERC20
        .connect(bidder2)
        .approve(nftAuctionAddress, 3000_000_000_000_000_000_000n);
      await nftAuction
        .connect(bidder2)
        .bid(3000_000_000_000_000_000_000n, testERC20Address);
      // 检查买家1 ETH 增加 2 ETH
      expect(await ethers.provider.getBalance(bidder1.address)).to.equal(
        bidder1BalanceBefore2 + ethers.parseEther("2")
      );
      // 检查买家2 竞价后 erc20代币减少 3000_000_000_000_000_000_000n
      expect(await testERC20.balanceOf(bidder2.address)).to.equal(
        bidder2BalanceBefore1 - 3000_000_000_000_000_000_000n
      );
      // 检查拍卖合约 erc20代币增加 3000_000_000_000_000_000_000n
      expect(await testERC20.balanceOf(nftAuctionAddress)).to.equal(
        3000_000_000_000_000_000_000n
      );

      //3.买家1再次出价4 ETH
      const bidder1BalanceBefore3 = await ethers.provider.getBalance(
        bidder1.address
      );
      const nftAuctionBalanceBefore3 = await ethers.provider.getBalance(
        nftAuctionAddress
      );
      const bidder2BalanceBefore3 = await testERC20.balanceOf(bidder2.address);
      const nftAuctionERC20BalanceBefore3 = await testERC20.balanceOf(
        nftAuctionAddress
      );
      await nftAuction
        .connect(bidder1)
        .bid(0, ethers.ZeroAddress, { value: ethers.parseEther("4") });
      // 检查买家1 竞价后 账户余额减少 4 ETH
      const bidder1BalanceAfter3 = await ethers.provider.getBalance(
        bidder1.address
      );
      expect(bidder1BalanceBefore3 - bidder1BalanceAfter3).to.gt(
        ethers.parseEther("4")
      );
      //拍卖合约增加 4 ETH
      expect(await ethers.provider.getBalance(nftAuctionAddress)).to.equal(
        nftAuctionBalanceBefore3 + ethers.parseEther("4")
      );
      // 检查买家2 竞价后 erc20代币增加 3000_000_000_000_000_000_000n
      expect(await testERC20.balanceOf(bidder2.address)).to.equal(
        bidder2BalanceBefore3 + 3000_000_000_000_000_000_000n
      );
      // 检查拍卖合约 erc20代币减少 3000_000_000_000_000_000_000n
      expect(await testERC20.balanceOf(nftAuctionAddress)).to.equal(
        nftAuctionERC20BalanceBefore3 - 3000_000_000_000_000_000_000n
      );
    });

    it("should reduce token after bid 2", async function () {
      //使用另外一种方式来验证余额变化
      //买家竞价后 代币减少 合约代币增加
      const {
        nftAuction,
        testNFTAddress,
        testERC20,
        pricefeedAddress,
        testERC20Address,
        feeManagerAddress,
        seller,
        bidder1,
        bidder2,
      } = await loadFixture(deployNftAuctionFixture);
      const nftAuctionAddress = await nftAuction.getAddress();
      await nftAuction.initialize(
        seller.address,
        1,
        testNFTAddress,
        1,
        ethers.parseEther("1"),
        3600,
        ethers.ZeroAddress,
        pricefeedAddress,
        feeManagerAddress
      );

      //1.买家1竞价2 ETH
      // 拍卖开始 买家1 竞价 2 ETH
      await expect(
        await nftAuction
          .connect(bidder1)
          .bid(0, ethers.ZeroAddress, { value: ethers.parseEther("2") })
      ).to.changeEtherBalances(
        [bidder1, nftAuctionAddress],
        [-ethers.parseEther("2"), ethers.parseEther("2")]
      );

      //2.买家2竞价 3000_000_000_000_000_000_000n ERC20代币
      // 查询买家1余额
      const bidder1BalanceBefore2 = await ethers.provider.getBalance(
        bidder1.address
      );
      //查询买家2ERC20代币余额
      const bidder2BalanceBefore1 = await testERC20.balanceOf(bidder2.address);
      //买家2使用ERC20代表竞价
      //授权拍卖合约可以转移bidder2的ERC20代币
      await testERC20
        .connect(bidder2)
        .approve(nftAuctionAddress, 3000_000_000_000_000_000_000n);
      await expect(
        await nftAuction
          .connect(bidder2)
          .bid(3000_000_000_000_000_000_000n, testERC20Address)
      ).to.changeTokenBalances(
        testERC20,
        [bidder2, nftAuctionAddress],
        [-3000_000_000_000_000_000_000n, 3000_000_000_000_000_000_000n]
      );
      // 检查买家1 ETH 增加 2 ETH
      expect(await ethers.provider.getBalance(bidder1.address)).to.equal(
        bidder1BalanceBefore2 + ethers.parseEther("2")
      );

      //3.买家1再次出价4 ETH
      const bidder2BalanceBefore3 = await testERC20.balanceOf(bidder2.address);
      const nftAuctionERC20BalanceBefore3 = await testERC20.balanceOf(
        nftAuctionAddress
      );
      await expect(
        await nftAuction
          .connect(bidder1)
          .bid(0, ethers.ZeroAddress, { value: ethers.parseEther("4") })
      ).to.changeEtherBalances(
        [bidder1, nftAuctionAddress],
        [-ethers.parseEther("4"), ethers.parseEther("4")]
      );

      // 检查买家2 竞价后 erc20代币增加 3000_000_000_000_000_000_000n
      expect(await testERC20.balanceOf(bidder2.address)).to.equal(
        bidder2BalanceBefore3 + 3000_000_000_000_000_000_000n
      );
      // 检查拍卖合约 erc20代币减少 3000_000_000_000_000_000_000n
      expect(await testERC20.balanceOf(nftAuctionAddress)).to.equal(
        nftAuctionERC20BalanceBefore3 - 3000_000_000_000_000_000_000n
      );
    });
  });

  describe("endAuction", function () {
    it("should revert Auction is already ended", async function () {
      const {
        nftAuction,
        testNFTAddress,
        pricefeedAddress,
        feeManagerAddress,
        seller,
      } = await loadFixture(deployNftAuctionFixture);
      await nftAuction.initialize(
        seller.address,
        1,
        testNFTAddress,
        1,
        ethers.parseEther("1"),
        3600,
        ethers.ZeroAddress,
        pricefeedAddress,
        feeManagerAddress
      );

      // 确保拍卖未结束
      expect(await nftAuction.ended()).to.equal(false);

      // 先结束拍卖（具体方法取决于您的合约实现）
      await nftAuction.connect(seller).endAuction();
      expect(await nftAuction.ended()).to.equal(true);
      // 确保拍卖已结束
      await expect(nftAuction.connect(seller).endAuction()).to.be.revertedWith(
        "Auction is already ended"
      );
    });

    it("should revert Auction has comes to endtime", async function () {
      const {
        nftAuction,
        testNFTAddress,
        pricefeedAddress,
        feeManagerAddress,
        seller,
      } = await loadFixture(deployNftAuctionFixture);
      await nftAuction.initialize(
        seller.address,
        1,
        testNFTAddress,
        1,
        1,
        3600,
        ethers.ZeroAddress,
        pricefeedAddress,
        feeManagerAddress
      );

      await time.increase(3601);
      await expect(nftAuction.connect(seller).endAuction()).to.be.revertedWith(
        "Auction has comes to endtime"
      );
    });

    it("check ownership of nft if nobidder", async function () {
      const {
        nftAuction,
        testNFT,
        testNFTAddress,
        pricefeedAddress,
        feeManagerAddress,
        seller,
      } = await loadFixture(deployNftAuctionFixture);
      await nftAuction.initialize(
        seller.address,
        1,
        testNFTAddress,
        1,
        1,
        3600,
        ethers.ZeroAddress,
        pricefeedAddress,
        feeManagerAddress
      );

      //结束前nft所有权在拍卖合约
      expect(await testNFT.ownerOf(1)).to.equal(seller.address);
      await nftAuction.connect(seller).endAuction();
      //结束后nft所有权在卖家
      expect(await testNFT.ownerOf(1)).to.equal(seller.address);
    });

    it("check ownership of nft if bidder with ETH is the highest bidder", async function () {
      const {
        nftAuction,
        testNFT,
        testNFTAddress,
        pricefeedAddress,
        feeManagerAddress,
        owner,
        seller,
        bidder1,
      } = await loadFixture(deployNftAuctionFixture);
      const nftAuctionAddress = await nftAuction.getAddress();
      await nftAuction.initialize(
        seller.address,
        1,
        testNFTAddress,
        1,
        1,
        3600,
        ethers.ZeroAddress,
        pricefeedAddress,
        feeManagerAddress
      );
      //结束前nft所有权在拍卖合约
      expect(await testNFT.ownerOf(1)).to.equal(seller.address);

      //买家1出价2 ETH
      await nftAuction
        .connect(bidder1)
        .bid(0, ethers.ZeroAddress, { value: ethers.parseEther("2") });

      // const nftAuctionBalanceBefore = await ethers.provider.getBalance(
      //   nftAuctionAddress
      // );
      const sellerBalanceBefore = await ethers.provider.getBalance(
        seller.address
      );
      const ownerBalanceBefore = await ethers.provider.getBalance(
        owner.address
      );
      //结束拍卖
      await expect(
        await nftAuction.connect(seller).endAuction()
      ).to.changeEtherBalance(nftAuctionAddress, -ethers.parseEther("2"));
      // const nftAuctionBalanceAfter = await ethers.provider.getBalance(
      //   nftAuctionAddress
      // );
      const sellerBalanceAfter = await ethers.provider.getBalance(
        seller.address
      );
      const ownerBalanceAfter = await ethers.provider.getBalance(owner.address);
      //注意 seller调用结束合约 本身会损耗gas 所以差额不会完全等于转账额  所以这里使用closeTo判断
      expect(
        sellerBalanceAfter -
          sellerBalanceBefore +
          ownerBalanceAfter -
          ownerBalanceBefore
      ).to.be.closeTo(ethers.parseEther("2"), 1000000000000000000n);
      //结束后nft所有权在买家2
      expect(await testNFT.ownerOf(1)).to.equal(bidder1.address);
    });

    it("check ownership of nft if bidder with ERC20 is the highest bidder", async function () {
      const {
        nftAuction,
        testERC20,
        testERC20Address,
        testNFT,
        testNFTAddress,
        pricefeedAddress,
        feeManagerAddress,
        owner,
        seller,
        bidder1,
        bidder2,
      } = await loadFixture(deployNftAuctionFixture);
      const nftAuctionAddress = await nftAuction.getAddress();
      await nftAuction.initialize(
        seller.address,
        1,
        testNFTAddress,
        1,
        1,
        3600,
        ethers.ZeroAddress,
        pricefeedAddress,
        feeManagerAddress
      );
      //结束前nft所有权在拍卖合约
      expect(await testNFT.ownerOf(1)).to.equal(seller.address);

      //买家1出价2 ETH
      await nftAuction
        .connect(bidder1)
        .bid(0, ethers.ZeroAddress, { value: ethers.parseEther("2") });
      //注意 这里的erc20代币需要提前给合约授权
      await testERC20
        .connect(bidder2)
        .approve(nftAuctionAddress, 3000_000_000_000_000_000_000n);
      await nftAuction
        .connect(bidder2)
        .bid(3000_000_000_000_000_000_000n, testERC20Address);
      const sellerTokenBalanceBefore = await testERC20.balanceOf(
        seller.address
      );
      const ownerTokenBalanceBefore = await testERC20.balanceOf(owner.address);
      //结束拍卖
      await expect(
        await nftAuction.connect(seller).endAuction()
      ).to.changeTokenBalance(
        testERC20,
        nftAuctionAddress,
        -3000_000_000_000_000_000_000n
      );
      const sellerTokenBalanceAfter = await testERC20.balanceOf(seller.address);
      const ownerTokenBalanceAfter = await testERC20.balanceOf(owner.address);
      //注意 seller调用结束合约 本身会损耗gas 所以差额不会完全等于转账额  所以这里使用closeTo判断
      expect(
        sellerTokenBalanceAfter -
          sellerTokenBalanceBefore +
          ownerTokenBalanceAfter -
          ownerTokenBalanceBefore
      ).to.equal(3000_000_000_000_000_000_000n);
      //结束后nft所有权在买家2
      expect(await testNFT.ownerOf(1)).to.equal(bidder2.address);
    });

    it("should emit AuctionEnded", async function () {
      const {
        nftAuction,
        testNFTAddress,
        pricefeedAddress,
        feeManagerAddress,
        seller,
      } = await loadFixture(deployNftAuctionFixture);
      await nftAuction.initialize(
        seller.address,
        1,
        testNFTAddress,
        1,
        1,
        3600,
        ethers.ZeroAddress,
        pricefeedAddress,
        feeManagerAddress
      );

      await expect(nftAuction.connect(seller).endAuction())
        .to.emit(nftAuction, "AuctionEnded")
        .withArgs(
          await nftAuction.highestBidder(),
          await nftAuction.highestBid()
        );
    });
  });
});
