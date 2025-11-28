// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";

contract EnergyShare {
    IERC20 public token;          // Ödeme için kullanılan ERC-20 (CihanToken)
    uint256 public pricePerUnit;  // 1 enerji birimi için ödenecek CHN miktarı (10^18 bazında)

    event EnergyTransferred(
        address indexed producer,
        address indexed consumer,
        uint256 energyAmount,
        uint256 tokenAmount
    );

    constructor(address _tokenAddress, uint256 _pricePerUnit) {
        require(_tokenAddress != address(0), "Invalid token address");
        require(_pricePerUnit > 0, "Price must be > 0");

        token = IERC20(_tokenAddress);
        pricePerUnit = _pricePerUnit;
    }

    // İstersen ileride onlyOwner ekleyebilirsin.
    function setPricePerUnit(uint256 _pricePerUnit) external {
        require(_pricePerUnit > 0, "Price must be > 0");
        pricePerUnit = _pricePerUnit;
    }

    // consumer: msg.sender
    // producer: parametre
    function transferEnergy(address producer, uint256 energyAmount) external {
        require(producer != address(0), "Invalid producer");
        require(energyAmount > 0, "Energy must be > 0");

        uint256 cost = energyAmount * pricePerUnit;

        // Tüketici, daha önce approve ile bu kontrata yetki vermiş olmalı
        bool ok = token.transferFrom(msg.sender, producer, cost);
        require(ok, "Token transfer failed");

        emit EnergyTransferred(producer, msg.sender, energyAmount, cost);
    }
}
