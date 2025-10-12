import { expect } from "chai";
import hre from "hardhat";
import {
  time,
  loadFixture,
} from "@nomicfoundation/hardhat-toolbox/network-helpers";

describe("PriceFeed", function () {
  async function deployPriceFeedFixture() {
    const [owner, user1] = await hre.ethers.getSigners();
    const blockTimestamp = await time.latest();
    const aggreagatorV3 = await hre.ethers.deployContract("AggreagatorV3", [
      18,
      10000000000000000n,
    ]);
    const aggreagatorV3Address = await aggreagatorV3.getAddress();
    const pricefeed = await hre.ethers.deployContract("PriceFeed");
    await pricefeed.setFeedPrice(hre.ethers.ZeroAddress, aggreagatorV3Address);

    return { pricefeed, aggreagatorV3, blockTimestamp, owner, user1 };
  }

  describe("Constructor", function () {
    it("should set the correct owner on deployment", async function () {
      const { pricefeed, owner } = await loadFixture(deployPriceFeedFixture);
      const contractOwner = await pricefeed.owner();
      expect(contractOwner).to.equal(owner.address);
    });
  });

  describe("setFeedPrice", function () {
    it("should not allow non-owner to set feed price", async function () {
      const { pricefeed, user1 } = await loadFixture(deployPriceFeedFixture);
      await expect(
        pricefeed
          .connect(user1)
          .setFeedPrice(hre.ethers.ZeroAddress, hre.ethers.ZeroAddress)
      )
        .to.be.revertedWithCustomError(pricefeed, "OwnableUnauthorizedAccount")
        .withArgs(user1.address);
    });

    it("should not allow zero address to set feed price", async function () {
      const { pricefeed } = await loadFixture(deployPriceFeedFixture);

      await expect(
        pricefeed.setFeedPrice(hre.ethers.ZeroAddress, hre.ethers.ZeroAddress)
      ).to.be.revertedWith("Invalid price feed");
    });
  });

  //getLatestPrice属于internal函数  不能直接测试 需要通过其他public/external函数间接测试
  describe("getLatestPrice", function () {
    it("should revert InvalidPrice", async function () {
      const { pricefeed, aggreagatorV3 } = await loadFixture(
        deployPriceFeedFixture
      );

      await aggreagatorV3.updateAnswer(0);

      await expect(
        pricefeed.getUsdValue(100, hre.ethers.ZeroAddress)
      ).to.be.revertedWithCustomError(pricefeed, "InvalidPrice");
    });

    it("should revert IncompleteRound", async function () {
      const { pricefeed, aggreagatorV3, blockTimestamp } = await loadFixture(
        deployPriceFeedFixture
      );

      await aggreagatorV3.updateRoundData(1, 1, 0, blockTimestamp);
      await expect(
        pricefeed.getUsdValue(100, hre.ethers.ZeroAddress)
      ).to.be.revertedWithCustomError(pricefeed, "IncompleteRound");
    });
  });

  describe("getUsdValue", function () {
    it("should revert Invalid amount", async function () {
      const { pricefeed } = await loadFixture(deployPriceFeedFixture);

      await expect(
        pricefeed.getUsdValue(0, hre.ethers.ZeroAddress)
      ).to.be.revertedWith("Invalid amount");
    });

    it("should revert MultiplicationOverflow", async function () {
      const { pricefeed } = await loadFixture(deployPriceFeedFixture);

      await expect(
        pricefeed.getUsdValue(hre.ethers.MaxUint256, hre.ethers.ZeroAddress)
      ).to.be.revertedWithCustomError(pricefeed, "MultiplicationOverflow");
    });

    it("should return correct USD value", async function () {
      const { pricefeed, aggreagatorV3 } = await loadFixture(
        deployPriceFeedFixture
      );

      await aggreagatorV3.updateAnswer(1000000000000000000n);

      const usdValue = await pricefeed.getUsdValue(100, hre.ethers.ZeroAddress);
      expect(usdValue).to.equal(100);
    });
  });
});
