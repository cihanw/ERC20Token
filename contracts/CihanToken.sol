// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

contract CihanToken is ERC20 {
    address public owner;

    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner can call");
        _;
    }

    constructor(uint256 initialSupply) ERC20("CihanToken", "CHN") {
        owner = msg.sender;
        _mint(msg.sender, initialSupply * 10 ** decimals());
    }

    // BONUS 1: Mint fonksiyonu
    // Sadece owner yeni token uretebilir
    function mint(address to, uint256 amount) external onlyOwner {
        _mint(to, amount);
    }

    // BONUS 1: Burn fonksiyonu
    // Herkes kendi bakiyesinden token yakabilir
    function burn(uint256 amount) external {
        _burn(msg.sender, amount);
    }
}
