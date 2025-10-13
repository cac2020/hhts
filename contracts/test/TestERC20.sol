// SPDX-License-Identifier: MIT
// Compatible with OpenZeppelin Contracts ^5.4.0
pragma solidity ^0.8.28;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {ERC20Permit} from "@openzeppelin/contracts/token/ERC20/extensions/ERC20Permit.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

contract TestERC20 is ERC20, Ownable, ERC20Permit {
    constructor(
        address initialOwner
    )
        ERC20("TestERC20", "TTK")
        Ownable(initialOwner)
        ERC20Permit("TestERC20") //permit功能允许用户通过签名授权他人代为操作代币，无需预先批准
    {}

    /**
     * @dev 铸造指定数量的代币并发送给指定地址
     * @param to 接收新铸造代币的地址
     * @param amount 要铸造的代币数量
     */
    function mint(address to, uint256 amount) public onlyOwner {
        _mint(to, amount);
    }
}
