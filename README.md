# EnergyShare & CihanToken Project

This project implements a decentralized energy trading application using a custom ERC20 token (**CihanToken**) and an **EnergyShare** contract for transactions. The system allows users to pay for energy units using the CHN token.

## 📄 Smart Contracts

The project consists of two main smart contracts located in the `contracts/` directory:

### 1. CihanToken (CHN)
A custom ERC20 token that serves as the currency for the ecosystem.
- **Symbol:** `CHN`
- **Features:**
  - **Minting:** Only the contract owner can mint new tokens (`mint` function).
  - **Burning:** Any user can burn their own tokens to reduce supply (`burn` function).
  - **Standard:** Inherits from OpenZeppelin's `ERC20`.

### 2. EnergyShare
A smart contract facilitating energy transactions between producers and consumers.
- **Payment:** Uses `CihanToken` for settlements.
- **Price:** Sets a `pricePerUnit` (tokens per energy unit).
- **Core Function:** `transferEnergy(address producer, uint256 energyAmount)`
  - Calculates cost (`energyAmount * pricePerUnit`).
  - Transfers tokens from the **consumer** (caller) to the **producer**.
  - **Requirement:** Consumer must `approve` the EnergyShare contract to spend their CHN tokens before calling this function.

## 💻 Frontend

The frontend is built with **React** and **Vite**, using **Ethers.js** for blockchain interactions.

### Prerequisites
- Node.js (v16 or higher)
- MetaMask wallet extension

### Setup & Run
1. Navigate to the frontend directory:
   ```bash
   cd frontend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the development server:
   ```bash
   npm run dev
   ```

## 🚀 Getting Started (Deployment)

Since the project uses raw Solidity files without a specific framework configuration (like Hardhat/Foundry) in the root, you can deploy using **Remix IDE** or set up a standard Hardhat environment.

1. **Deploy CihanToken:**
   - Deploy with an `initialSupply`.
   - Note the contract address.

2. **Deploy EnergyShare:**
   - Constructor arguments: `TokenAddress` (from step 1) and `PricePerUnit`.

3. **Frontend Configuration:**
   - Update the frontend configuration with the new contract addresses and ABI.

## 📜 License
MIT
