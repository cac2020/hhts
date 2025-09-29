// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Clones} from "@openzeppelin/contracts/proxy/Clones.sol";
import {Initializable} from "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import {OwnableUpgradeable} from "@openzeppelin/contracts-upgradeable/access/OwnableUpgradeable.sol";
import {UUPSUpgradeable} from "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";

import {NFTAuction} from "./NFTAuction.sol";

contract NFTAuctionFactory is
    Initializable,
    OwnableUpgradeable,
    UUPSUpgradeable
{
    //所有拍卖地址
    address[] public auctions;
    //拍卖集合
    mapping(uint256 tokenId => address auction) public auctionMap;
    //创建拍卖事件
    event AuctionCreated(address indexed auctionAddress, uint256 tokenId);
    // 喂价器
    address public priceFeed;
    //手续费管理器
    address public feeManager;
    //实现合约地址
    address public implementation;
    //下一个拍卖id
    uint256 public nextAuctionId;

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        _disableInitializers();
    }

    /**
     * @dev 初始化函数
     * @param _implementation 实现合约地址
     * @param _priceFeed 喂价器
     * @param _feeManager 手续费管理器
     */
    function initialize(
        address _implementation,
        address _priceFeed,
        address _feeManager
    ) public initializer {
        //初始为部署账户 等部署完成、设置参数完成后将所有权转移给管理员地址
        __Ownable_init(msg.sender);
        __UUPSUpgradeable_init();

        require(_implementation != address(0), "Invalid auction");
        require(_feeManager != address(0), "Invalid fee Manager");
        require(_priceFeed != address(0), "Invalid price feed");

        implementation = _implementation;
        priceFeed = _priceFeed;
        feeManager = _feeManager;
    }

    /**
     * 创建拍卖
     * @param _nft NFT合约地址
     * @param _tokenId NFT ID
     * @param _startingPrice 起始价格
     * @param _duration 拍卖持续时间
     * @param _paymentToken 支付资产类型 0x 地址表示eth，其他地址表示erc20
     */
    function createAuction(
        address _nft,
        uint256 _tokenId,
        uint256 _startingPrice,
        uint256 _duration,
        address _paymentToken
    ) external returns (address auctionAddress) {
        //克隆创建拍卖
        auctionAddress = Clones.clone(implementation);
        //初始化拍卖
        NFTAuction(auctionAddress).initialize(
            msg.sender,
            nextAuctionId,
            _nft,
            _tokenId,
            _startingPrice,
            _duration,
            _paymentToken,
            priceFeed,
            feeManager
        );
        // 添加拍卖
        auctions.push(auctionAddress);
        auctionMap[nextAuctionId] = auctionAddress;
        //拍卖id自增
        nextAuctionId++;
        // 触发创建事件
        emit AuctionCreated(auctionAddress, _tokenId);
    }

    /**
     * @dev 查询所有拍卖
     * @notice 查询所有拍卖
     * @return address[] 所有拍卖地址
     */
    function getAuctions() external view returns (address[] memory) {
        return auctions;
    }

    /**
     * @dev 查询具体拍卖 
     * @notice 查询具体拍卖
     * @param _auctionId 拍卖id
     * @return address 拍卖地址
     */
    function getAuction(uint256 _auctionId) external view returns (address) {
        return auctionMap[_auctionId];
    }

    /**
     * @dev 升级函数
     * @notice 升级函数
     * @param newImplementation_ 新的实现合约地址
     */
    function _authorizeUpgrade(
        address newImplementation_
    ) internal override onlyOwner {}
}
