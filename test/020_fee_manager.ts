import { expect } from "chai";
import hre, { ethers } from "hardhat";
import {
  time,
  loadFixture,
} from "@nomicfoundation/hardhat-toolbox/network-helpers";

describe("FeeManager", function () {
  async function deployFeeManagerFixture() {
    const [owner, user1] = await hre.ethers.getSigners();
    const blockTimestamp = await time.latest();
    const feeManager = await hre.ethers.deployContract("FeeManager", [
      200,
      owner.address,
    ]);

    return { feeManager, blockTimestamp, owner, user1 };
  }

  describe("Constructor", function () {
    it("should set the correct base FeeRate", async function () {
      await expect(
        hre.ethers.deployContract("FeeManager", [10001, ethers.ZeroAddress])
      ).to.be.revertedWith("Rate too high");
    });

    it("should set the valid receiver", async function () {
      await expect(
        hre.ethers.deployContract("FeeManager", [200, ethers.ZeroAddress])
      ).to.be.revertedWith("Invalid receiver");
    });

    it("should return the correct baseFeeRate and feeReceiver", async function () {
      const { feeManager, owner } = await loadFixture(deployFeeManagerFixture);
      expect(await feeManager.baseFeeRate()).to.equal(200);
      expect(await feeManager.feeReceiver()).to.equal(owner.address);
    });

    it("should return the correct owner", async function () {
      const { feeManager, owner } = await loadFixture(deployFeeManagerFixture);
      expect(await feeManager.owner()).to.equal(owner.address);
    });
  });

  describe("setFeeReceiver", function () {
    it("should not allow non-owner to set fee receiver", async function () {
      const { feeManager, user1 } = await loadFixture(deployFeeManagerFixture);
      await expect(feeManager.connect(user1).setFeeReceiver(user1.address))
        .to.be.revertedWithCustomError(feeManager, "OwnableUnauthorizedAccount")
        .withArgs(user1.address);
    });

    it("should not allow zero address to set fee receiver", async function () {
      const { feeManager } = await loadFixture(deployFeeManagerFixture);
      await expect(
        feeManager.setFeeReceiver(ethers.ZeroAddress)
      ).to.be.revertedWith("Invalid receiver");
    });

    it("should set the fee receiver", async function () {
      const { feeManager, user1 } = await loadFixture(deployFeeManagerFixture);
      await feeManager.setFeeReceiver(user1.address);
      expect(await feeManager.feeReceiver()).to.equal(user1.address);
    });

    it("should emit FeeReceiverUpdated event", async function () {
      const { feeManager, user1 } = await loadFixture(deployFeeManagerFixture);
      await expect(feeManager.setFeeReceiver(user1.address))
        .to.emit(feeManager, "FeeReceiverUpdated")
        .withArgs(user1.address);
    });
  });

  describe("setTieredRate", function () {
    it("should not allow non-owner to set tiered rate", async function () {
      const { feeManager, user1 } = await loadFixture(deployFeeManagerFixture);
      await expect(feeManager.connect(user1).setTieredRate(1000, 200))
        .to.be.revertedWithCustomError(feeManager, "OwnableUnauthorizedAccount")
        .withArgs(user1.address);
    });

    it("should not allow zero threshold to set tiered rate", async function () {
      const { feeManager } = await loadFixture(deployFeeManagerFixture);
      await expect(feeManager.setTieredRate(0, 500)).to.be.revertedWith(
        "Invalid threshold"
      );
      await expect(feeManager.setTieredRate(1000, 0)).to.be.revertedWith(
        "Rate should be between 0 and 10000"
      );
      await expect(feeManager.setTieredRate(1000, 10001)).to.be.revertedWith(
        "Rate should be between 0 and 10000"
      );
    });

    it("should set the tiered rate", async function () {
      const { feeManager } = await loadFixture(deployFeeManagerFixture);
      await feeManager.setTieredRate(1000, 500);
      const [threshold, rate] = await feeManager.tieredRates(0);
      expect(threshold).to.equal(1000);
      expect(rate).to.equal(500);
    });
    it("should update rate for existing threshold", async function () {
      const { feeManager } = await loadFixture(deployFeeManagerFixture);
      await feeManager.setTieredRate(1000, 500);
      await expect(feeManager.setTieredRate(1000, 400))
        .to.emit(feeManager, "TieredRateUpdated")
        .withArgs(1000, 400);
      const [, rate] = await feeManager.tieredRates(0);
      expect(rate).to.equal(400);
    });

    it("should set the tiered rate for multiple thresholds", async function () {
      const { feeManager } = await loadFixture(deployFeeManagerFixture);
      await feeManager.setTieredRate(1000, 500);
      await feeManager.setTieredRate(2000, 400);
      await expect(feeManager.setTieredRate(1500, 450))
        .to.emit(feeManager, "TieredRateUpdated")
        .withArgs(1500, 450);
      const [threshold1, rate1] = await feeManager.tieredRates(0);
      const [threshold2, rate2] = await feeManager.tieredRates(1);
      const [threshold3, rate3] = await feeManager.tieredRates(2);
      expect(threshold1).to.equal(1000);
      expect(rate1).to.equal(500);
      expect(threshold2).to.equal(1500);
      expect(rate2).to.equal(450);
      expect(threshold3).to.equal(2000);
      expect(rate3).to.equal(400);
    });
  });

  describe("getTieredRate", function () {
    it("should assemble the right index", async function () {
      const { feeManager } = await loadFixture(deployFeeManagerFixture);
      await feeManager.setTieredRate(1000, 500);
      await expect(feeManager.getTieredRate(1)).to.be.revertedWith(
        "Index out of bounds"
      );
    });
    it("should return the correct tiered rate", async function () {
      const { feeManager } = await loadFixture(deployFeeManagerFixture);
      await feeManager.setTieredRate(1000, 500);
      const [threshold, rate] = await feeManager.getTieredRate(0);
      expect(threshold).to.equal(1000);
      expect(rate).to.equal(500);
    });
  });

  describe("calculateFee", function () {
    it("should calculate the fee correctly", async function () {
      const { feeManager, owner } = await loadFixture(deployFeeManagerFixture);
      await feeManager.setTieredRate(1000, 500);
      await feeManager.setTieredRate(2000, 400);
      const [applicableRate1, feeReceiver1] = await feeManager.calculateFee(
        800
      );
      const [applicableRate2, feeReceiver2] = await feeManager.calculateFee(
        1500
      );
      expect(applicableRate1).to.equal(200);
      expect(feeReceiver1).to.equal(owner.address);
      expect(applicableRate2).to.equal(500);
      expect(feeReceiver2).to.equal(owner.address);
    });
  });
});
