![Dark Tales collection banner](branding/collection-banner.png)

# Dark Tales / Тёмные сказки

**These tales remember you.**

Dark Tales is a personal digital art project inspired by Russian folklore and Slavic folk horror. Four illustrations explore familiar fairy-tale figures through charcoal shadows, ember gold, weathered ornament and uneasy moonlight.

The Firebird guards a garden of ash. A living hut chooses who may enter. Black water keeps the princess’s second face. Koschei hides an eternity inside a single needle.

## The collection

| Work | Russian title |
| --- | --- |
| Firebird: Garden of Ash | Жар-птица: Пепельный сад |
| The Hut: The Forest Is Watching | Избушка: Лес смотрит на тебя |
| The Princess: Curse of the Black Water | Царевна: Проклятие чёрной воды |
| Koschei: The Last Needle | Кощей: Последняя игла |

Four artworks describe the series; this number is not a statement of token supply or edition size.

## Next-series artwork drafts

Four additional illustrations are prepared: **Leshy, Navi, Gorynych and Kikimora**. The [gallery and working files](drafts/next-series/README.md) include original PNGs, Russian and English descriptions, and draft item cards. A [downloadable ZIP package](https://raw.githubusercontent.com/nikitazatlov-commits/dark-tales/main/packages/dark-tales-next-series-2026-12-14.zip) is also available.

A further group — **Baba Yaga, Vodyanoy, Likho the One-Eyed and Kot Bayun** — has its own [gallery and working files](drafts/third-series/README.md) and [ZIP package](https://raw.githubusercontent.com/nikitazatlov-commits/dark-tales/main/packages/dark-tales-third-series-2026-12-14.zip).

Alternate [blood horror versions](drafts/third-series/blood-variants/README.md) of that group are available separately, with revised descriptions and a first animation plan. The base images remain available; the variants do not represent additional minted tokens.

These are artwork preparations for a possible next series. Collection selection, edition size, prices and royalties remain to be decided; publishing repository files does not mint tokens or create sale orders.

## Project status

The four original image files are published in `assets/`, with prepared JSON metadata in `metadata/` and checksums in `artwork-manifest.json`. This repository documents the collection and includes a read-only OpenSea API connection check with credential-handling tests. The first public-data access check succeeded with HTTP 200; see the [verified run](https://github.com/nikitazatlov-commits/dark-tales/actions/runs/49030344782).

A separate prepare-only ERC-721 contract and unsigned deployment preflight are included. That preparation workflow has not signed or broadcast a deployment; a signing backend and automated sale orders are not configured. Work on the [OpenSea Studio collection](https://opensea.io/collection/dark-tales-798999705) is tracked separately in the [current project state](docs/project-state.md). Historical preparation reports do not establish the Studio collection's current contract or token inventory.

## Continuing work

Use the existing working local chat and browser connection. Start with [AGENTS.md](AGENTS.md) and [docs/project-state.md](docs/project-state.md); update the state after verified actions so the project can resume without creating another chat or repeating setup.

## Connection check

The [GitHub Actions workflow](.github/workflows/opensea-connection.yml) checks public market data and the project’s public account using read-only requests. Save the OpenSea key as the `OPENSEA_API_KEY` repository Actions secret; do not commit it. The check runs on relevant changes to `main` and can also be started manually. It does not sign transactions, mint NFTs or trade.

[Инструкция по подключению на русском](docs/connect-opensea-ru.md)

## Planned use of the OpenSea API

- Retrieve and validate NFT and collection metadata.
- Monitor listings, sales and collection activity.
- Maintain a consistent catalogue of the project’s own works.
- Prepare collection-management workflows subject to the platform’s supported features, permissions and applicable rules.

Initial integration is intended for data access and monitoring. Any subsequent wallet operations require separately configured authorization, edition and price settings, and spending limits. Credentials and signing keys are not part of this public repository.

## Project links

- [OpenSea profile](https://opensea.io/Nikita1Cartmann2/holdings)
- [Artwork files and metadata](docs/artworks.md)
- [Оформление OpenSea: готовые поля и файлы](docs/opensea-setup-ru.md)
- [Подготовка первого NFT: контракт, тесты и оценка газа](docs/nft-preparation-ru.md)
- [Collection description — English](docs/collection-en.md)
- [Описание коллекции — русский](docs/collection-ru.md)
- [Integration plan](docs/integration-plan.md)

## Artwork and buyer terms

Marketplace listings will identify the relevant NFT, network, edition size, image storage and buyer terms before a sale. Token ownership does not by itself transfer copyright or exclusive rights in an image. This repository does not grant an artwork licence; any permissions will be stated in the applicable offer and only to the extent the seller is entitled to grant them.

---

**Тёмные сказки** — личный проект цифровых иллюстраций по мотивам русского фольклора. Здесь собраны описание серии и план интеграции с OpenSea. Файлы работ и тексты карточек подготовлены; автоматический выпуск и продажа NFT в этом репозитории пока не реализованы.
