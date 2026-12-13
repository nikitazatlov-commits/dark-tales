// SPDX-License-Identifier: UNLICENSED
pragma solidity 0.8.30;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";

/// @notice Fixed four-work series. Deployment mints only the first artwork.
/// @dev Metadata URIs have no setter. Remaining works can be minted once each,
///      in order, by the contract owner. Ownership transfer requires acceptance.
contract DarkTales is ERC721, Ownable2Step {
    uint256 public constant MAX_SUPPLY = 4;
    uint256 public totalMinted;
    string private collectionMetadataURI;
    string[4] private artworkMetadataURIs;

    error EmptyMetadataURI();
    error SeriesComplete();

    constructor(
        address initialOwner,
        string memory collectionURI,
        string[4] memory artworkURIs
    ) ERC721("Dark Tales", "DTALES") Ownable(initialOwner) {
        if (bytes(collectionURI).length == 0) revert EmptyMetadataURI();
        collectionMetadataURI = collectionURI;
        for (uint256 i = 0; i < MAX_SUPPLY; i++) {
            if (bytes(artworkURIs[i]).length == 0) revert EmptyMetadataURI();
            artworkMetadataURIs[i] = artworkURIs[i];
        }
        totalMinted = 1;
        _safeMint(initialOwner, 1);
    }

    function contractURI() public view returns (string memory) {
        return collectionMetadataURI;
    }

    function tokenURI(uint256 tokenId) public view override returns (string memory) {
        _requireOwned(tokenId);
        return artworkMetadataURIs[tokenId - 1];
    }

    function mintNext() external onlyOwner returns (uint256 tokenId) {
        if (totalMinted >= MAX_SUPPLY) revert SeriesComplete();
        tokenId = ++totalMinted;
        _safeMint(owner(), tokenId);
    }
}
