// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Initializable} from "@openzeppelin/contracts/proxy/utils/Initializable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {IERC721} from "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {PriceFeed} from "./PriceFeed.sol";
import {FeeManager} from "./FeeManager.sol";

//import "hardhat/console.sol";

contract NFTAuction is Initializable, ReentrancyGuard {
    // 记录用户出价，包含出价者地址、金额和美元价值
    event BidPlaced(address indexed bidder, uint256 amount, uint256 usdValue);
    // 记录拍卖结束，包含获胜者地址和最终金额
    event AuctionEnded(address indexed winner, uint256 amount);
    // 记录资金退还，包含退款用户和金额
    event FundsRefunded(address indexed bidder, uint256 amount);

    //拍卖ID
    uint256 public auctionId;
    // 卖家
    address public seller;
    // 拍卖持续时间
    uint256 public duration;
    // 起始价格
    uint256 public startPrice;
    // 开始时间
    uint256 public startTime;
    // 是否结束
    bool public ended;
    // 最高出价者
    address public highestBidder;
    // 最高价格
    uint256 public highestBid;
    // NFT合约地址
    address public nftContract;
    // NFT ID
    uint256 public tokenId;
    // 参与竞价的资产类型 0x 地址表示eth，其他地址表示erc20
    // 0x0000000000000000000000000000000000000000 表示eth
    address public tokenAddress;

    // 喂价器地址
    address public priceFeed;
    //手续费管理器地址
    address public feeManager;

    // 初始化创建拍卖
    function initialize(
        address _seller,
        uint256 _auctionId,
        address _nftContract,
        uint256 _tokenId,
        uint256 _startPrice,
        uint256 _duration,
        address _paymentToken,
        address _priceFeed,
        address _feeManager
    ) public initializer {
        require(_seller != address(0), "Invalid seller");
        require(_auctionId > 0, "Invalid auctionId");
        require(_nftContract != address(0), "Invalid NFT contract");
        require(_startPrice > 0, "Invalid start price");
        require(_duration >= 3600, "Invalid duration"); //至少1小时
        require(_priceFeed != address(0), "Invalid priceFeed");
        require(_feeManager != address(0), "Invalid feeManager");

        auctionId = _auctionId;
        seller = _seller;
        nftContract = _nftContract;
        tokenId = _tokenId;
        startPrice = _startPrice;
        startTime = block.timestamp;
        duration = _duration;
        tokenAddress = _paymentToken;
        priceFeed = _priceFeed;
        feeManager = _feeManager;
    }

    /**
     * @dev 竞拍
     * @param _amount 竞拍金额
     * @param _bidToken 竞拍资产类型 0x 地址表示eth，其他地址表示erc20
     */
    function bid(
        uint256 _amount,
        address _bidToken
    ) external payable nonReentrant {
        require(!ended, "Auction is already ended");
        require(
            startTime + duration > block.timestamp,
            "Auction is out of time"
        );
        if (_bidToken != address(0)) {
            //ERC20
            require(_amount > 0, "Amount must be greater than 0");
        }

        //统一转换为USD计价
        if (_bidToken == address(0)) {
            _amount = msg.value;
        }
        uint256 payValue = PriceFeed(priceFeed).getUsdValue(_amount, _bidToken);
        //起始价格换算为美元计价
        uint256 startUSDPrice = PriceFeed(priceFeed).getUsdValue(
            startPrice,
            address(0)
        );
        //之前的最高价换算为美元计价
        uint256 highestUSDBid = highestBid > 0
            ? PriceFeed(priceFeed).getUsdValue(highestBid, tokenAddress)
            : 0;

        //校验竞价大小:大于起拍价 && 大于当前最高价
        uint256 minRequiredBid = startUSDPrice > highestUSDBid
            ? startUSDPrice
            : highestUSDBid;
        require(
            payValue > minRequiredBid,
            "Bid must be higher than highest bid and start price"
        );

        //当前合约（拍卖市场）接收竞价 （注意不是卖家接收竞价，转来转去 会消耗ETH 暂时由合约代为保管 最后拍卖结束时再转给卖家）
        //ETH转账会自动接收 不需要处理；erc20转账 使用transferFrom函数
        if (_bidToken != address(0)) {
            //注意：使用ERC20代币进行竞价前 需要提前授权拍卖合约可以转移bidder2的ERC20代币
            IERC20(_bidToken).transferFrom(msg.sender, address(this), _amount);
        }

        //当前合约（拍卖市场）退回上一个最高价
        if (highestBid > 0) {
            if (tokenAddress == address(0)) {
                //ETH退回
                payable(highestBidder).transfer(highestBid);
            } else {
                //erc20退回
                IERC20(tokenAddress).transfer(highestBidder, highestBid);
            }
            emit FundsRefunded(highestBidder, highestBid);
        }

        //设置竞价信息
        highestBidder = msg.sender;
        highestBid = _amount;
        tokenAddress = _bidToken;

        emit BidPlaced(msg.sender, _amount, payValue);
    }

    /**
     * 卖家结束拍卖
     */
    function endAuction() external nonReentrant {
        require(!ended, "Auction is already ended");
        require(
            startTime + duration > block.timestamp,
            "Auction has comes to endtime"
        );

        ended = true;

        if (highestBidder != address(0)) {
            // 根据最高出价计算手续费
            uint256 payValue = PriceFeed(priceFeed).getUsdValue(
                highestBid,
                tokenAddress
            );
            (uint256 feePercentage, address feeReceiver) = FeeManager(
                feeManager
            ).calculateFee(payValue);
            //收费 付给收费地址
            uint256 feeAmount = (highestBid * feePercentage) / 10000; // 按万分数计算
            //console.log("feeAmount=", feeAmount);
            //给卖家最后获得拍卖价值
            uint256 sellerAmount = highestBid - feeAmount;
            //console.log("sellerAmount=", sellerAmount);

            // 转移NFT给最高出价者
            IERC721(nftContract).safeTransferFrom(
                seller,
                highestBidder,
                tokenId
            );

            // 转移资金给卖家和手续费接收者
            if (tokenAddress == address(0)) {
                // ETH支付
                (bool sellerSuccess, ) = seller.call{value: sellerAmount}("");
                require(sellerSuccess, "Payment to seller failed");
                //支付手续费
                (bool feeSuccess, ) = feeReceiver.call{value: feeAmount}("");
                require(feeSuccess, "Payment to fee receiver failed");
            } else {
                // ERC20支付
                IERC20 token = IERC20(tokenAddress);
                require(
                    token.transfer(seller, sellerAmount),
                    "Payment to seller failed"
                );
                //支付手续费
                require(
                    token.transfer(feeReceiver, feeAmount),
                    "Payment to fee receiver failed"
                );
            }
        }
        //else {
        // 没有出价，将NFT返还给卖家
        //如果只是授权 则不需要转移  只要取消授权就可以
        //IERC721(nftContract).transferFrom(address(this), seller, tokenId);
        //}

        emit AuctionEnded(highestBidder, highestBid);
    }
}
