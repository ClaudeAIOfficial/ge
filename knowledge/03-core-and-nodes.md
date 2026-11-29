# Dogecoin Core and running a node

Dogecoin Core is the reference full node and desktop wallet. Download it only from the official GitHub releases page: https://github.com/dogecoin/dogecoin/releases

## Latest release

VERIFY BEFORE LAUNCH: The latest release recorded here is Dogecoin Core 1.14.9 (1 December 2024), a minor release that fixes bugs inherited from upstream Bitcoin and Namecoin code. All users on all platforms were strongly recommended to upgrade.

## Running a node

Default ports: 22556 for peer-to-peer connections and 22555 for RPC. Run `dogecoin-cli help` to list RPC commands and `dogecoin-cli help <command>` for details. A full node needs a reliable internet connection and substantial disk space; pruning can reduce disk use. The Foundation's Dogebox project aims to make running a node plug-and-play.
