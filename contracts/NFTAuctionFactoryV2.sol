// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {NFTAuctionFactory} from "./NFTAuctionFactory.sol";

contract NFTAuctionFactoryV2 is NFTAuctionFactory{
    
    function sayHello() external pure returns (string memory) {
        return "Hello, World!";
    }
    
}