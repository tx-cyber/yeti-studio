#[test_only]
module yeti_studio::studio_tests;

use sui::coin::{Self, Coin};
use sui::package::Publisher;
use sui::sui::SUI;
use sui::test_scenario as ts;
use yeti_studio::studio::{Self, Can, Wall, Yeti, YetiNFT};

public struct FAKE has drop {}
const ANN: address = @0xA;
const BOB: address = @0xB;

#[test]
fun water_goes_to_the_fund_and_remixes_count() {
    let mut s = ts::begin(ANN);
    studio::init_for_testing(s.ctx());
    s.next_tx(ANN);
    studio::give(coin::mint_for_testing<SUI>(3_000, s.ctx()), s.ctx());
    s.next_tx(studio::water_fund());
    let got = s.take_from_sender<Coin<SUI>>();
    assert!(got.value() == 3_000);
    s.return_to_sender(got);

    s.next_tx(ANN);
    let mut wall = s.take_shared<Wall>();
    let can = s.take_from_sender<Can>();
    studio::post(&mut wall, &can, b"One".to_string(), b"look".to_string(), option::none(), s.ctx());
    s.return_to_sender(can);
    s.next_tx(ANN);
    let yeti = s.take_from_sender<Yeti>();
    let first = object::id(&yeti);
    s.return_to_sender(yeti);

    s.next_tx(BOB);
    studio::give(coin::mint_for_testing<SUI>(1, s.ctx()), s.ctx());
    s.next_tx(BOB);
    let can = s.take_from_sender<Can>();
    studio::post(&mut wall, &can, b"Two".to_string(), b"look".to_string(), option::some(first), s.ctx());
    assert!(studio::remixes(&wall, first) == 1);
    s.return_to_sender(can);
    ts::return_shared(wall);
    s.end();
}

#[test, expected_failure(abort_code = studio::EWrongCoin)]
fun other_coins_do_not_count() {
    let mut s = ts::begin(ANN);
    studio::give(coin::mint_for_testing<FAKE>(5, s.ctx()), s.ctx());
    s.end();
}

#[test]
fun mint_yeti_nft_with_display_and_remix_attribution() {
    let mut s = ts::begin(ANN);
    studio::init_for_testing(s.ctx());

    // Publisher receives the package Publisher cap in init (used to register Display V2)
    s.next_tx(ANN);
    let publisher = s.take_from_sender<Publisher>();
    assert!(publisher.from_package<YetiNFT>());
    s.return_to_sender(publisher);

    // Ann pours clean water to unlock her Can
    studio::give(coin::mint_for_testing<SUI>(5_000, s.ctx()), s.ctx());

    // Ann mints her original YetiNFT backed by a Walrus snapshot
    s.next_tx(ANN);
    let mut wall = s.take_shared<Wall>();
    let can_ann = s.take_from_sender<Can>();
    let blob_id = b"wAlRuS_bLoB_001".to_string();
    let img_url = b"https://aggregator.walrus-testnet.walrus.space/v1/blobs/wAlRuS_bLoB_001".to_string();
    studio::mint_yeti(
        &mut wall,
        &can_ann,
        b"Frosty Groove".to_string(),
        b"look-code-v1".to_string(),
        blob_id,
        img_url,
        option::none(),
        s.ctx(),
    );
    s.return_to_sender(can_ann);

    // Verify Ann owns the YetiNFT with expected fields
    s.next_tx(ANN);
    let mut ann_nft = s.take_from_sender<YetiNFT>();
    let ann_nft_id = object::id(&ann_nft);
    assert!(*studio::nft_name(&ann_nft) == b"Frosty Groove".to_string());
    assert!(*studio::nft_look_code(&ann_nft) == b"look-code-v1".to_string());
    assert!(*studio::nft_walrus_blob_id(&ann_nft) == b"wAlRuS_bLoB_001".to_string());
    assert!(
        *studio::nft_image_url(&ann_nft)
            == b"https://aggregator.walrus-testnet.walrus.space/v1/blobs/wAlRuS_bLoB_001".to_string(),
    );
    assert!(studio::nft_creator(&ann_nft) == ANN);
    assert!(studio::nft_parent_id(&ann_nft).is_none());
    assert!(studio::nft_remixes(&ann_nft) == 0);
    assert!(studio::remixes(&wall, ann_nft_id) == 0);

    // Bob pours clean water and mints a remix pointing to Ann's YetiNFT
    s.next_tx(BOB);
    studio::give(coin::mint_for_testing<SUI>(2_000, s.ctx()), s.ctx());
    s.next_tx(BOB);
    let can_bob = s.take_from_sender<Can>();
    studio::mint_yeti(
        &mut wall,
        &can_bob,
        b"Neon Yeti Remix".to_string(),
        b"look-code-v2".to_string(),
        b"wAlRuS_bLoB_002".to_string(),
        b"https://aggregator.walrus-testnet.walrus.space/v1/blobs/wAlRuS_bLoB_002".to_string(),
        option::some(ann_nft_id),
        s.ctx(),
    );
    assert!(studio::remixes(&wall, ann_nft_id) == 1);
    s.return_to_sender(can_bob);

    // Bob also posts a snapshot remix on the wall pointing to Ann's YetiNFT
    s.next_tx(BOB);
    let can_bob2 = s.take_from_sender<Can>();
    studio::post_with_snapshot(
        &mut wall,
        &can_bob2,
        b"Wall Remix".to_string(),
        b"look-code-v3".to_string(),
        b"wAlRuS_bLoB_003".to_string(),
        option::some(ann_nft_id),
        s.ctx(),
    );
    assert!(studio::remixes(&wall, ann_nft_id) == 2);
    s.return_to_sender(can_bob2);

    // Ann syncs her NFT's live remix count from the Wall
    s.next_tx(ANN);
    studio::sync_remixes(&wall, &mut ann_nft);
    assert!(studio::nft_remixes(&ann_nft) == 2);

    s.return_to_sender(ann_nft);
    ts::return_shared(wall);
    s.end();
}

#[test, expected_failure(abort_code = studio::EUnknownParent)]
fun mint_yeti_rejects_unknown_parent() {
    let mut s = ts::begin(ANN);
    studio::init_for_testing(s.ctx());
    s.next_tx(ANN);
    studio::give(coin::mint_for_testing<SUI>(1_000, s.ctx()), s.ctx());
    s.next_tx(ANN);
    let mut wall = s.take_shared<Wall>();
    let can = s.take_from_sender<Can>();
    let fake_parent = object::id_from_address(@0xDEAD);
    studio::mint_yeti(
        &mut wall,
        &can,
        b"Ghost Remix".to_string(),
        b"look".to_string(),
        b"blob".to_string(),
        b"https://aggregator.walrus-testnet.walrus.space/v1/blobs/blob".to_string(),
        option::some(fake_parent),
        s.ctx(),
    );
    s.return_to_sender(can);
    ts::return_shared(wall);
    s.end();
}

#[test]
fun starter_studio_can_unlocks_mint_and_wall() {
    let mut s = ts::begin(ANN);
    studio::init_for_testing(s.ctx());

    s.next_tx(ANN);
    studio::claim_studio_can(s.ctx());

    s.next_tx(ANN);
    let mut wall = s.take_shared<Wall>();
    let can = s.take_from_sender<Can>();
    let (sui_amt, usdc_amt) = studio::given(&can);
    assert!(sui_amt == 0 && usdc_amt == 0);

    studio::mint_yeti(
        &mut wall,
        &can,
        b"Free Mint Yeti".to_string(),
        b"look-starter".to_string(),
        b"blob-starter".to_string(),
        b"https://aggregator.walrus-testnet.walrus.space/v1/blobs/blob-starter".to_string(),
        option::none(),
        s.ctx(),
    );
    studio::post_with_snapshot(
        &mut wall,
        &can,
        b"Free Wall Yeti".to_string(),
        b"look-wall".to_string(),
        b"blob-wall".to_string(),
        option::none(),
        s.ctx(),
    );
    s.return_to_sender(can);

    s.next_tx(ANN);
    let nft = s.take_from_sender<YetiNFT>();
    let yeti = s.take_from_sender<Yeti>();
    assert!(*studio::nft_name(&nft) == b"Free Mint Yeti".to_string());
    assert!(studio::remixes(&wall, object::id(&nft)) == 0);
    assert!(studio::remixes(&wall, object::id(&yeti)) == 0);
    s.return_to_sender(nft);
    s.return_to_sender(yeti);
    ts::return_shared(wall);
    s.end();
}
