/// Yeti Studio. Water first, wall second.
///
/// `give` sends every coin straight to the Lofi Foundation's water fund and leaves the giver
/// with a jerrycan that remembers how much they gave. Only somebody with a jerrycan can hang a
/// yeti on the wall. A yeti made from another one points back at it while the first one counts
/// how often it was remixed. This contract never holds money; the address of the fund is fixed in the code
/// (make the package immutable after publishing, so that no later version can change it).
module yeti_studio::studio;

use std::string::String;
use std::type_name;
use sui::coin::Coin;
use sui::display_registry::{Self, DisplayRegistry};
use sui::event;
use sui::package::{Self, Publisher};
use sui::table::{Self, Table};

/// The water fund, as published on donate.lofifoundation.com
const WATER_FUND: address = @0xb1a99b2135e594ed62506352a79362a146dda11398cacb187cb42533b66ce69c;
const USDC: vector<u8> = b"dba34672e30cb065b1f93e3ab55318768fd6fef66c15942c9f7cb846e2f900e7::usdc::USDC";

const MAX_NAME: u64 = 40;
const MAX_LOOK: u64 = 2400;
const MAX_BLOB_ID: u64 = 128;
const MAX_URL: u64 = 512;

const ENothingGiven: u64 = 0;
const EWrongCoin: u64 = 1;
const ETooLong: u64 = 2;
const EUnknownParent: u64 = 3;
const EEmpty: u64 = 4;

public struct STUDIO has drop {}

/// Proof that its owner gave water. It cannot be sold or handed on.
public struct Can has key {
    id: UID,
    sui: u64,
    usdc: u64,
    pours: u64,
}

public struct Yeti has key, store {
    id: UID,
    name: String,
    maker: address,
    /// The same text that is in the link, so anybody can draw him again
    look: String,
    walrus_blob_id: String,
    parent: Option<ID>,
}

/// Wallet-visible 3D Yeti NFT backed by a Walrus PNG snapshot and remix lineage.
public struct YetiNFT has key, store {
    id: UID,
    name: String,
    look_code: String,
    walrus_blob_id: String,
    image_url: String,
    creator: address,
    parent_id: Option<ID>,
    remixes: u64,
}

public struct Wall has key {
    id: UID,
    /// Every yeti on the wall and how often it was remixed
    remixes: Table<ID, u64>,
}

public struct Given has copy, drop { from: address, sui: u64, usdc: u64 }
public struct Posted has copy, drop {
    yeti: ID,
    maker: address,
    name: String,
    look: String,
    walrus_blob_id: String,
    parent: Option<ID>,
}
public struct YetiMinted has copy, drop {
    nft_id: ID,
    creator: address,
    name: String,
    look_code: String,
    walrus_blob_id: String,
    image_url: String,
    parent_id: Option<ID>,
}

fun init(otw: STUDIO, ctx: &mut TxContext) {
    package::claim_and_keep(otw, ctx);
    transfer::share_object(Wall { id: object::new(ctx), remixes: table::new(ctx) });
}

/// Register wallet-visible Display V2 templates for `YetiNFT` and `Yeti` via Sui's DisplayRegistry (`0xd`).
entry fun setup_display(
    registry: &mut DisplayRegistry,
    publisher: &mut Publisher,
    ctx: &mut TxContext,
) {
    let (mut yeti_display, yeti_cap) = display_registry::new_with_publisher<Yeti>(
        registry,
        publisher,
        ctx,
    );
    yeti_display.set(&yeti_cap, b"name".to_string(), b"{name}".to_string());
    yeti_display.set(
        &yeti_cap,
        b"description".to_string(),
        b"A yeti made in Yeti Studio by somebody who gave clean water".to_string(),
    );
    display_registry::share(yeti_display);
    transfer::public_transfer(yeti_cap, ctx.sender());

    let (mut nft_display, nft_cap) = display_registry::new_with_publisher<YetiNFT>(
        registry,
        publisher,
        ctx,
    );
    nft_display.set(&nft_cap, b"name".to_string(), b"{name}".to_string());
    nft_display.set(
        &nft_cap,
        b"description".to_string(),
        b"A custom 3D Yeti crafted in Yeti Studio by a clean-water supporter. Open the look code to remix it in 3D.".to_string(),
    );
    nft_display.set(&nft_cap, b"image_url".to_string(), b"{image_url}".to_string());
    nft_display.set(&nft_cap, b"project_url".to_string(), b"https://yetistudio.xyz".to_string());
    nft_display.set(&nft_cap, b"creator".to_string(), b"{creator}".to_string());
    display_registry::share(nft_display);
    transfer::public_transfer(nft_cap, ctx.sender());
}

fun amounts<T>(coin: &Coin<T>): (u64, u64) {
    let value = coin.value();
    assert!(value > 0, ENothingGiven);
    let name = type_name::with_defining_ids<T>();
    if (name == type_name::with_defining_ids<sui::sui::SUI>()) (value, 0)
    else {
        let usdc = USDC;
        assert!(name.as_string().as_bytes() == &usdc, EWrongCoin);
        (0, value)
    }
}

/// First gift: the coin goes to the water fund, the giver gets a can.
entry fun give<T>(coin: Coin<T>, ctx: &mut TxContext) {
    let (sui, usdc) = amounts(&coin);
    transfer::public_transfer(coin, WATER_FUND);
    event::emit(Given { from: ctx.sender(), sui, usdc });
    transfer::transfer(Can { id: object::new(ctx), sui, usdc, pours: 1 }, ctx.sender());
}

/// Later gifts fill the same can.
entry fun give_more<T>(can: &mut Can, coin: Coin<T>, ctx: &TxContext) {
    let (sui, usdc) = amounts(&coin);
    transfer::public_transfer(coin, WATER_FUND);
    event::emit(Given { from: ctx.sender(), sui, usdc });
    can.sui = can.sui + sui;
    can.usdc = can.usdc + usdc;
    can.pours = can.pours + 1;
}

/// Mint a starter studio can so 0-SUI testnet passkey users can mint Yetis and post to the wall.
public fun claim_studio_can(ctx: &mut TxContext) {
    transfer::transfer(Can { id: object::new(ctx), sui: 0, usdc: 0, pours: 0 }, ctx.sender());
}

/// Hang a yeti on the wall. `parent` is the yeti he was remixed from.
entry fun post(wall: &mut Wall, can: &Can, name: String, look: String, parent: Option<ID>, ctx: &mut TxContext) {
    post_with_snapshot(wall, can, name, look, b"".to_string(), parent, ctx);
}

/// Hang a yeti on the wall with a Walrus PNG snapshot blob ID.
entry fun post_with_snapshot(
    wall: &mut Wall,
    can: &Can,
    name: String,
    look: String,
    walrus_blob_id: String,
    parent: Option<ID>,
    ctx: &mut TxContext,
) {
    let _ = can.pours;
    assert!(!name.is_empty() && !look.is_empty(), EEmpty);
    assert!(
        name.length() <= MAX_NAME
            && look.length() <= MAX_LOOK
            && walrus_blob_id.length() <= MAX_BLOB_ID,
        ETooLong,
    );
    parent.do_ref!(|p| {
        assert!(wall.remixes.contains(*p), EUnknownParent);
        let n = &mut wall.remixes[*p];
        *n = *n + 1;
    });
    let yeti = Yeti {
        id: object::new(ctx),
        name,
        maker: ctx.sender(),
        look,
        walrus_blob_id,
        parent,
    };
    let id = object::id(&yeti);
    wall.remixes.add(id, 0);
    event::emit(Posted {
        yeti: id,
        maker: yeti.maker,
        name: yeti.name,
        look: yeti.look,
        walrus_blob_id: yeti.walrus_blob_id,
        parent,
    });
    transfer::public_transfer(yeti, ctx.sender());
}

/// Mint a wallet-visible YetiNFT backed by a Walrus PNG snapshot and register it on the Wall for remix tracking.
entry fun mint_yeti(
    wall: &mut Wall,
    can: &Can,
    name: String,
    look_code: String,
    walrus_blob_id: String,
    image_url: String,
    parent_id: Option<ID>,
    ctx: &mut TxContext,
) {
    let _ = can.pours;
    assert!(!name.is_empty() && !look_code.is_empty() && !image_url.is_empty(), EEmpty);
    assert!(
        name.length() <= MAX_NAME
            && look_code.length() <= MAX_LOOK
            && walrus_blob_id.length() <= MAX_BLOB_ID
            && image_url.length() <= MAX_URL,
        ETooLong,
    );
    parent_id.do_ref!(|p| {
        assert!(wall.remixes.contains(*p), EUnknownParent);
        let n = &mut wall.remixes[*p];
        *n = *n + 1;
    });
    let nft = YetiNFT {
        id: object::new(ctx),
        name,
        look_code,
        walrus_blob_id,
        image_url,
        creator: ctx.sender(),
        parent_id,
        remixes: 0,
    };
    let id = object::id(&nft);
    wall.remixes.add(id, 0);
    event::emit(YetiMinted {
        nft_id: id,
        creator: nft.creator,
        name: nft.name,
        look_code: nft.look_code,
        walrus_blob_id: nft.walrus_blob_id,
        image_url: nft.image_url,
        parent_id,
    });
    transfer::public_transfer(nft, ctx.sender());
}

/// Sync the live remix count from the shared Wall onto a YetiNFT object.
entry fun sync_remixes(wall: &Wall, nft: &mut YetiNFT) {
    let id = object::id(nft);
    if (wall.remixes.contains(id)) {
        nft.remixes = wall.remixes[id];
    };
}

public fun remixes(wall: &Wall, yeti: ID): u64 { wall.remixes[yeti] }
public fun given(can: &Can): (u64, u64) { (can.sui, can.usdc) }
public fun water_fund(): address { WATER_FUND }
public fun nft_name(nft: &YetiNFT): &String { &nft.name }
public fun nft_look_code(nft: &YetiNFT): &String { &nft.look_code }
public fun nft_walrus_blob_id(nft: &YetiNFT): &String { &nft.walrus_blob_id }
public fun nft_image_url(nft: &YetiNFT): &String { &nft.image_url }
public fun nft_creator(nft: &YetiNFT): address { nft.creator }
public fun nft_parent_id(nft: &YetiNFT): Option<ID> { nft.parent_id }
public fun nft_remixes(nft: &YetiNFT): u64 { nft.remixes }

#[test_only]
public fun init_for_testing(ctx: &mut TxContext) { init(STUDIO {}, ctx) }
