// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";

contract HandleRegistry {

    IERC20 public constant USDC = IERC20(0x3600000000000000000000000000000000000000);

    uint256 public constant PRICE_3_CHARS = 50 * 1e6;
    uint256 public constant PRICE_4_CHARS = 20 * 1e6;
    uint256 public constant PRICE_5_CHARS =  5 * 1e6;

    address public owner;

    struct Handle {
        address owner;
        uint256 expiry;
    }

    mapping(string => Handle) private handles;
    mapping(address => string) private primaryHandle;

    event HandleRegistered(string handle, address owner, uint256 expiry);
    event HandleRenewed(string handle, uint256 newExpiry);
    event HandleTransferred(string handle, address from, address to);

    constructor() {
        owner = msg.sender;
    }

    modifier onlyOwner() {
        require(msg.sender == owner, "Not owner");
        _;
    }

    modifier onlyHandleOwner(string calldata handle) {
        require(handles[handle].owner == msg.sender, "Not handle owner");
        _;
    }

    function getPrice(string calldata handle, uint8 months) public pure returns (uint256) {
        require(months == 3 || months == 6 || months == 9 || months == 12, "Invalid duration");
        uint256 length = bytes(handle).length;
        require(length >= 3, "Handle too short");
        uint256 yearlyPrice;
        if (length == 3) {
            yearlyPrice = PRICE_3_CHARS;
        } else if (length == 4) {
            yearlyPrice = PRICE_4_CHARS;
        } else {
            yearlyPrice = PRICE_5_CHARS;
        }
        return (yearlyPrice * months) / 12;
    }

    function _isValidHandle(string calldata handle) internal pure returns (bool) {
        bytes memory b = bytes(handle);
        if (b.length < 3 || b.length > 20) return false;
        for (uint256 i = 0; i < b.length; i++) {
            bytes1 char = b[i];
            bool isLower = char >= 0x61 && char <= 0x7A;
            bool isDigit = char >= 0x30 && char <= 0x39;
            bool isUnderscore = char == 0x5F;
            if (!isLower && !isDigit && !isUnderscore) return false;
        }
        return true;
    }function register(string calldata handle, uint8 months) external {
        require(_isValidHandle(handle), "Invalid handle");
        require(
            handles[handle].owner == address(0) || block.timestamp > handles[handle].expiry,
            "Handle taken"
        );
        require(months == 3 || months == 6 || months == 9 || months == 12, "Invalid duration");

        uint256 price = getPrice(handle, months);
        uint256 duration = uint256(months) * 30 days;

        USDC.transferFrom(msg.sender, address(this), price);

        handles[handle] = Handle({
            owner: msg.sender,
            expiry: block.timestamp + duration
        });

        if (bytes(primaryHandle[msg.sender]).length == 0) {
            primaryHandle[msg.sender] = handle;
        }

        emit HandleRegistered(handle, msg.sender, block.timestamp + duration);
    }

    function renew(string calldata handle, uint8 months) external {
        require(handles[handle].owner == msg.sender, "Not handle owner");
        require(months == 3 || months == 6 || months == 9 || months == 12, "Invalid duration");

        uint256 price = getPrice(handle, months);
        uint256 duration = uint256(months) * 30 days;

        USDC.transferFrom(msg.sender, address(this), price);

        uint256 currentExpiry = handles[handle].expiry;
        uint256 newExpiry = (block.timestamp > currentExpiry)
            ? block.timestamp + duration
            : currentExpiry + duration;

        handles[handle].expiry = newExpiry;

        emit HandleRenewed(handle, newExpiry);
    }

    function transfer(string calldata handle, address newOwner) external onlyHandleOwner(handle) {
        require(newOwner != address(0), "Zero address");
        require(block.timestamp <= handles[handle].expiry, "Handle expired");

        address oldOwner = handles[handle].owner;
        handles[handle].owner = newOwner;

        if (keccak256(bytes(primaryHandle[oldOwner])) == keccak256(bytes(handle))) {
            delete primaryHandle[oldOwner];
        }

        if (bytes(primaryHandle[newOwner]).length == 0) {
            primaryHandle[newOwner] = handle;
        }

        emit HandleTransferred(handle, oldOwner, newOwner);
    }

    function getHandle(string calldata handle) external view returns (address, uint256) {
        Handle memory h = handles[handle];
        return (h.owner, h.expiry);
    }

    function isAvailable(string calldata handle) external view returns (bool) {
        return handles[handle].owner == address(0) || block.timestamp > handles[handle].expiry;
    }

    function getPrimaryHandle(address wallet) external view returns (string memory) {
        return primaryHandle[wallet];
    }

    function withdraw() external onlyOwner {
        uint256 balance = USDC.balanceOf(address(this));
        require(balance > 0, "Nothing to withdraw");
        USDC.transfer(owner, balance);
    }
}