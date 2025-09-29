// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {AggregatorV3Interface} from "@chainlink/contracts/src/v0.8/shared/interfaces/AggregatorV3Interface.sol";


contract PriceFeed is Ownable{
    // Chainlink价格预言机
    mapping(address => address) private priceFeeds;
    // 定义自定义错误
    error InvalidPrice();
    error IncompleteRound();
    error MultiplicationOverflow();

    constructor() Ownable(msg.sender){
    }

    /**
     * 设置币种喂价价格地址
     * @param _tokenAddress 币种地址
     * @param _priceFeed 价格地址
     */
    function setFeedPrice(address _tokenAddress, address _priceFeed) public onlyOwner {
        require(_priceFeed != address(0), "Invalid price feed");
        priceFeeds[_tokenAddress] = _priceFeed;
    }

    /**
     * @dev 获取最新价格
     * @param priceFeed 价格接口
     * @return 最新价格
     */
    function getLatestPrice(
        AggregatorV3Interface priceFeed
    ) internal view returns (int256) {
        // 从价格预言机获取最新一轮的价格数据
        // roundId 当前价格数据的轮次ID
        // price 最新的价格值，*****可能为负数******
        // startedAt 价格数据开始时的时间戳
        // updatedAt 价格更新的时间戳
        //answeredInRound 价格实际对应的轮次ID
        (
            /*uint80 roundId*/,
            int256 price,
            ,
            uint256 updatedAt,
            /*uint80 answeredInRound*/
        ) = priceFeed.latestRoundData();

        //chaink 返回价格可能出现负数
        //require(price > 0, "Invalid price");
        if (price <= 0) {
            revert InvalidPrice();
        }
        // 验证价格数据的有效性
        // 检查更新时间是否有效，确保价格数据完整
        //require(updatedAt > 0, "Incomplete round");
        if (updatedAt <= 0) {
            revert IncompleteRound();
        }
        // 检查价格数据是否为最新，防止使用过期价格
        //require(answeredInRound >= roundId, "Stale price");
        //if (answeredInRound < roundId) {
        //    revert StalePrice();
        //}
        return price;
    }

    /**
     * @dev 将代币金额转换为美元价值
     * @param _amount 代币数量
     * @param _bidToken 币种地址
     * @return 美元价值（单位：wei对应的美元价值）
     */
    function getUsdValue(
        uint256 _amount,
        address _bidToken
    ) external view returns (uint256) {
        require(_amount > 0, "Invalid amount");

        AggregatorV3Interface priceFeed = AggregatorV3Interface(priceFeeds[_bidToken]);
        int256 price = getLatestPrice(priceFeed);
        // 价格预言机返回的价格通常有8-18位小数，需要根据实际情况调整
        // 假设代币有18位小数
        uint256 priceDecimals = priceFeed.decimals();
        // 确保不会发生溢出
        uint256 positivePrice = uint256(price);

        if (_amount != 0 && positivePrice > type(uint256).max / _amount) {
            revert MultiplicationOverflow();
        }

        // 计算美元价值：(amount * price) / (10^priceDecimals)
        return (_amount * positivePrice) / (10 ** priceDecimals);
    }
}
