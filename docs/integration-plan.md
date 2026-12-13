# OpenSea integration plan

The read-only connection probe and its manual/push-triggered workflow are implemented. The remaining items describe intended work, not an already running unattended service.

## Prepared

- Four separate square PNG illustrations, 1254 × 1254 pixels.
- Collection and artwork descriptions in Russian and English.
- Editable draft buyer terms.
- Public project documentation for an API access application.

## Implemented connection probe

The `automation/check_opensea.py` probe validates a public data response and suppresses credentials, response bodies and raw exception messages in reports. Tests run without real credentials. Store the API key in GitHub Actions Secrets; live access is confirmed only by a successful workflow run. See [the setup guide](connect-opensea-ru.md).

## Remaining API integration

1. Establish supported and authorized OpenSea API access.
2. Verify authentication, account identity and permitted capabilities.
3. Retrieve the project’s collection and item metadata once blockchain identifiers exist.
4. Monitor listings and sales with rate-limit handling and duplicate-event protection.
5. Record observed events with source references and timestamps.

## Implemented unsigned NFT preparation

The repository now includes a capped ERC-721 contract, local Anvil tests, pinned metadata validation and a read-only Polygon deployment-fee simulation. Deployment would mint only the first artwork; no transactions are signed or broadcast by the preparation workflow. See [the preparation guide](nft-preparation-ru.md).

## Requirements before wallet operations

- Select the network, working wallet, contract and signing method.
- Agree edition size, price, payment currency, royalty settings and listing duration.
- Set an explicit total network-fee budget and permitted actions.
- Finalize seller information, buyer terms and durable image and metadata links.
- Validate the transaction or order against the agreed limits before signing.
- Provide deployment, transaction and order identifiers after confirmed execution.

An API key alone is not wallet signing authority. Marketplace authentication, wallet authorization and blockchain signatures are separate parts of the workflow.

## Unattended operation

A persistent execution service, credentials, event storage, operating schedule and error-stop policy still need to be configured and tested. No always-on service is supplied by these documentation files.

## References

- https://docs.opensea.io/reference/api-keys
- https://docs.opensea.io/reference/auth
- https://docs.opensea.io/reference/mcp
- https://docs.opensea.io/docs/buy-and-sell-nfts
