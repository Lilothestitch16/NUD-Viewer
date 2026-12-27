// Names for textures whose picture is known, by checksum and size of the picture data: the .nut has none, so these were written by looking at each one.
// col: colour, nrm: normal map, env: reflection cube map.
(function (G) {
'use strict';
const TEXTURES = {
  // Delfino Plaza, regular and Omega
  '443BD13A_128x128': 'XDolpic_Sand_col', // 20000000
  '0F94E9DB_512x512': 'XDolpic_MountainRock_col', // 20000001
  'C263AF50_64x64': 'XDolpic_StonePaving_col', // 20000002
  '8A00449B_32x256': 'XDolpic_TrimStrips_col', // 20000003
  '96A81B15_128x512': 'XDolpic_GrassCliff_col', // 20000004
  '9FADABCC_128x1024': 'XDolpic_AwningCurtain_col', // 20000005
  '8B727B4B_128x512': 'XDolpic_TileWoodRail_col', // 20000006
  '3D32B216_256x256': 'XDolpic_Grass_col', // 20000007
  '4FBD82DE_128x256': 'XDolpic_DiamondWall_col', // 20000008
  '7FA52FA9_128x512': 'XDolpic_PavementBrick_col', // 20000009
  'C7D841FD_512x512': 'XDolpic_HouseWindows_col', // 2000000A
  '0E5228A1_128x1024': 'XDolpic_RoofTiles_col', // 2000000C
  '356C0A7E_512x256': 'XDolpic_TowerWalls_col', // 2000000D
  '904BB83D_128x256': 'XDolpic_WickerMat_col', // 2000000E
  '7974A29B_128x512': 'XDolpic_WaveWall_col', // 2000000F
  'F8BDD2FA_128x512': 'XDolpic_GrassBrickEdge_col', // 20000010
  'CDCB196E_128x512': 'XDolpic_TreeLattice_col', // 20000011
  'FE0AA2B2_128x256': 'XDolpic_RedAwning_col', // 20000012
  '1A4EAB8B_128x128': 'XDolpic_PalmTree_col', // 20000013
  'E7032EC2_128x512': 'XDolpic_GroundShadows_col', // 20000014
  'EF56E2DE_128x256': 'XDolpic_PlazaTiles_col', // 20000017
  '08893B34_128x256': 'XDolpic_TileBorderPale_col', // 20000018
  '2A02CB5C_128x256': 'XDolpic_TileBorder_col', // 2000001B
  'A8DD7843_128x256': 'XDolpic_MosaicPathRed_col', // 2000001C
  'B0ADBDDE_128x256': 'XDolpic_WhitePlanks_col', // 2000001E
  'DBB4B3B7_32x32': 'XDolpic_BlueWhiteBlur_col', // 2000001F
  '259B69A3_512x512': 'XDolpic_ShineMosaic_col', // 20000020
  'DB9B25C9_256x256': 'XDolpic_PlatformTop_col', // 20000022
  '8FD6361D_1024x256': 'XDolpic_SkyCloud_col', // 20000023
  '02ACDAFC_256x256': 'XDolpic_TowerPalmBlur_col', // 20000024
  '187CAB7D_512x256': 'XDolpic_TownPierFar_col', // 20000025
  'A8E42F86_128x256': 'XDolpic_RoofTilesRed_col', // 20000026
  'BD488123_256x256': 'XDolpic_GrayRock_col', // 20000027
  'F4D3B802_128x256': 'XDolpic_WhiteWisps_col', // 20000028
  'F74C0E0F_128x256': 'XDolpic_MosaicPathBlue_col', // 20000029
  '93A75151_256x1024': 'XDolpic_GrassCliffDark_col', // 2000002E
  '4829B0F0_128x256': 'XDolpic_WhitePlanksRed_col', // 2000002F
  '8E38A228_256x256': 'XDolpic_WoodPlanks_col', // 20000030
  'A75231ED_256x256': 'XDolpic_PlatformPaint_col', // 20000031
  'D189C4E1_256x256': 'XDolpic_PlatformStreaks_col', // 20000032
  'D43A2FEA_128x128': 'XDolpic_Seagull_col', // 20000034
  'C6121B0A_32x32': 'XDolpic_ShineEye_col', // 20000037
  '8DA4829F_256x256': 'XDolpic_RainbowDolphin_col', // 20000038
  'E0A08354_128x128': 'XDolpic_GreenGrate_col', // 20000039
  'AB736567_128x128': 'XDolpic_SteelGrate_col', // 2000003B
  'CF67A5BE_128x64': 'XDolpic_TrussBar_col', // 2000003C
  '053DC93F_128x128': 'XDolpic_BluePlate_col', // 2000003D
  '87D2DF3B_128x256': 'XDolpic_Waterfall_col', // 2000003E
  '0B4FA04B_64x64': 'XDolpic_White_col', // 2000003F
  '7A537B2F_32x32': 'XDolpic_Platform_env', // 20000041
  'BC72E327_128x64': 'XDolpic_WaterSplash_col', // 20000049
  'ACD64D36_256x256': 'XDolpic_PlatformTop_nrm', // 2000004C
  'CF67E94E_32x32': 'XDolpic_Gold_env', // 2000004D
  '46A62303_32x32': 'XDolpic_DarkGold_env', // 20000054
  'C5BC34A9_64x64': 'XDolpic_GoldYellow_col', // 20000055
  '0D30BAE3_32x32': 'XDolpic_GoldBright_env', // 20000056
  '4E237267_128x128': 'XDolpic_Water_env', // 20000057
  '2BDF9364_512x512': 'XDolpic_ShutterHouses_col', // 20000058
  '4C8D25B9_256x128': 'XDolpic_Windows_col', // 2000005A
  'DBCEFAF6_256x256': 'XDolpic_SeaWaves_nrm', // 2000005D
  '34AC5246_512x256': 'XDolpic_PlatformFrame_col', // 20000062
  'C74155F0_128x512': 'XDolpic_DiamondWallGray_col', // 20000065
  '4367495C_256x512': 'XDolpic_GoldGate_col', // 20000066
  '3CD2639D_256x256': 'XDolpic_SunEmblem_col', // 20000067
  'EE98FE6F_128x128': 'XDolpic_SeaSparkle_col', // 20000068
  'D5E36032_512x512': 'XDolpic_PlatformFrameOmega_col', // 2000007C
};
// Material names of the Brawl stages, as end of the name: starts of the names. A .nud keeps only the hash of the name (NU_materialHash); the names in the .mta files showed
// how it is made, and the others were found by searching for names that give the hash. Every one of these gives the hash of a material in the game's files.
const MATERIALS = {
  '_S_CUS_0xa4031041___A_OFF_____NORMEXP16___VTC_': 'phong7_ phong8_ phong10_ phong11_ phong12_ phong13_ phong15_ phong16_ phong17_ phong18_ phong19_ phong20_ phong21_ phong23_ phong24_ phong25_ phong27_ phong29_ phong30_ phong31_ phong32_ phong33_ phong34_ phong37_ phong41_ phong42_ phong44_ phong45_ phong46_ phong47_ phong48_ phong50_ phong51_ phong52_ phong54_ phong55_ phong56_ phong58_ phong59_ phong60_ phong61_ phong63_ phong64_ phong65_ phong66_ phong68_ phong70_ phong71_ phong72_ phong73_ phong74_ phong75_ phong76_ phong78_ phong80_ phong82_ phong85_ phong86_ phong87_ phong88_ phong89_ phong90_ phong91_ phong92_ phong93_ phong94_ phong95_ phong96_ phong97_ phong98_ phong99_ phong101_ phong102_ phong103_ phong104_ phong106_ phong107_ phong108_ phong110_ phong111_ phong113_ phong114_ phong117_ phong118_ phong119_ phong120_ phong121_ phong123_ phong124_ phong126_ phong127_ phong128_ phong130_ phong131_ phong132_ phong133_ phong135_ phong136_ phong138_ phong139_ phong140_ phong141_ phong143_ phong144_ phong148_ phong149_ phong151_ phong153_ phong154_ phong155_ phong157_ phong158_',
  '_S_CUS_0xa4011001___A_OFF__NORMEXP16___VTC_': 'ashibaYuka1_ Bay04_ Bay16_ Bay17_ Bay18_ body_01_ Dome03_ enkei_ etcYukaB_ funsuiYukaB1_ iruka_ ishiYukaA_ itaYuka_ madoDoor_ mainYukaA1_ mainYukaB1_ parts03_ phong3_ Shaft02_ Shaft03_ shikimono_ station01_ station03_ station05_ station09_ station10_ whiteKabeB_ XDolpic_ashibaYuka1_ XDolpic_enkei_ XDolpic_etcYukaB_ XDolpic_funsuiYukaB1_ XDolpic_iruka_ XDolpic_ishiYukaA_ XDolpic_itaYuka_ XDolpic_madoDoor_ XDolpic_mainYukaA1_ XDolpic_mainYukaB1_ XDolpic_shikimono_ XDolpic_whiteKabeB_ XDolpic_yukaWakuA_ yukaWakuA_',
  '_S_CUS_0xa4011001___A_OFF__VTC_': 'bg_phong14 bg_phong15 bg_phong16 bg_phong17 bg_phong18 bg_phong20 bg_phong23 bg_phong25 bg_phong28 bg1_phong37 phong1 phong2 phong3 phong4 phong5 phong8 phong9 phong10 phong11 phong13 phong14 phong15 phong16 phong17 phong18 phong19 phong20 phong21 phong22 phong23 phong25 phong26 phong27 phong28 phong29 phong35 phong37 phong39 phong42',
  '_S_CUS_0xa4011001____VTC_': 'bg1_phong34 bg1_phong41 phong0 phong1 phong2 phong3 phong4 phong5 phong6 phong7 phong8 phong9 phong10 phong11 phong12 phong16 phong28 phong31 phong32 phong33 phong34 phong35 phong37 phong38 phong39 phong40 phong41 phong43 phong46 phong54',
  '_S_CUS_0xa4001001___A_OFF____NORMEXP16___VTC_': 'phong0 phong1 phong4 phong5 phong7 phong11 phong13 phong15 phong16 phong18 phong19 phong20 phong21 phong23 phong26 phong27 phong30 phong31 phong33 phong34 phong37 phong39 phong42 phong43 phong48 phong50 phong51 phong57',
  '_S_CUS_0xa4001041___A_OFF_____NORMEXP16___VTC_': 'phong0 phong2_ phong3_ phong4_ phong5_ phong6_ phong8_ phong10_ phong11 phong14_ phong15_ phong21 phong21_ phong30 phong37 phong38 phong45 phong47 phong50 phong51 phong85 phong102',
  '_S_CUS_0xa3c11001___A_AB_____NORMEXP16___VTC_': 'cloud001_ cloud002_ cloud006_ cloud007_ cloud008_ cloud009_ cloud010_ cloud011_ cloud012_ cloud013_ cloud014_ cloud015_ cloud016_ cloud017_ cloud018_ cloud019_ cloud020_ cloud021_ cloud022_ cloud023_ cloud024_',
  '_S_CUS_0xa4011001___A_OFF_____NORMEXP16___VTC_': 'houseEtcB2_ lambert109_ lambert110_ lambert112_ lambert115_ lambert117_ lambert120_ lambert122_ phong2 phong31 phong34 phong35 phong48_ phong49_ phong50_ phong51_ XDolpic_houseEtcB2_',
  '_S_CUS_0xa2011001___A_OFF____NORMEXP16___VTC_': 'phong5 phong6 phong42 phong44 phong47 phong52 phong53 phong54 phong55 phong56 phong57 phong59 phong64 phong66 phong67',
  '_S_CUS_0xa4011001___A_OFF____NORMEXP16___VTC_': 'phong2 phong5 phong9 phong34 phong54 phong55 phong56 phong57 phong60 phong61 phong65 phong66 phong67 phong68 phong69',
  '_S_CUS_0xa2011001___AT_GREATER128___NORMEXP16___VTC_': 'bg1_phong4 phong4 phong30 phong31 phong32 phong33 phong34 phong35 phong36 phong37 phong38 phong39 phong40 phong87_',
  '_S_CUS_0xa4011001_____VTC_': 'chikei_phong26_ chikei_phong51_ gomi_phong31_ gomi_phong34_ gomi_phong35_ gomi_phong37_ phong0_ phong26_ phong28_ phong31_ phong34_ phong35_ phong37_ phong51_',
  '_S_CUS_0xa4011001____VTC__AT_GREATER128_': 'bg_phong76 bg_phong78 bg_phong80 bg_phong95 bg_phong97 phong13 phong25 phong39 phong76 phong78 phong80 phong95 phong97',
  '_S_CUS_0xa2011001___A_OFF_____NORMEXP16___VTC_': 'ashiba05_ bg_phong4 parts16_ phong2_ phong4 phong21 phong38 phong49 phong51 phong52 phong90 phong93 XDolpic_ashiba05_',
  '_S_CUS_0xa4011001___A_AB__VTC_': 'bg_phong8 bg_phong27 bg_phong98 phong1 phong6 phong7 phong8 phong17 phong27 phong42 phong44 phong98',
  '_S_CUS_0xa2001041___NORMEXP16___VTC_': 'phong1_ phong2_ phong3_ phong4_ phong5_ phong6_ phong7_ phong16_ phong17_ phong29_ phong31_ phong32_',
  '_S_CUS_0xa4011041___A_OFF__VTC_': 'phong47 phong48 phong49 phong50 phong51 phong52 phong54 phong55 phong57 phong59 phong61 phong62',
  '_S_CUS_0xa3c01181_______NORMEXP16___VTC____A_ADD_AT_ZWRITE_OFF': 'phong0_line_06_ phong2_line_04_ phong3_line_07_ phong4_line_01_ phong5_line_02_ phong6_line_03 warp_flash3_ warp_line_05_ Wplane_warp_plane1_ Wplane_warp_plane2_ Wplane_warp_plane3_',
  '_S_CUS_0xa4001001___NORMEXP16___VTC_': 'Body_ phong0_ phong1_ phong2_ phong3_ phong4_ phong5_ phong6_ phong7_ phong8_ phong9_',
  '_S_CUS_0xa2011001____VTC__A_AB': 'phong55 phong56 phong57 phong58 phong59 phong60 phong68 phong70 phong71 phong75',
  '_S_CUS_0xa4011001__1__VTC__AT_GREATER128_': 'bg_phong83 bg_phong84 bg_phong86 bg_phong91 bg_phong93 phong83 phong84 phong86 phong91 phong93',
  '_S_CUS_0xa2011001___NORMEXP16___VTC_': 'phong4_ phong5_ phong15_ phong19_ phong23_ phong27_ suna_1_ XDolpic_suna_1_ XDolpic_yamakusachi_ yamakusachi_',
  '_S_CUS_0xa2001001______VTC__AT_GREATER192_': 'phong5 phong6 phong7 phong9 phong10 phong11 phong16 phong17',
  '_S_CUS_0xa2001001_____NORMEXP16___VTC_': 'phong0 phong10_ phong20_ phong53_ phong77_ phong78_ phong79_ phong88_',
  '_S_CUS_0xa2011001_____NORMEXP16___VTC_': 'phong2 phong4 phong7 phong10 phong16 phong36 phong39 phong50_',
  '_S_CUS_0xa4031041___A_OFF___CULLNONE__NORMEXP16___VTC_': 'phong28_ phong38_ phong43_ phong49_ phong69_ phong150_ phong152_ phong156_',
  '_S_CUS_0xa4031041___AT_GREATER128___CULLNONE__NORMEXP16___VTC_': 'phong26_ phong35_ phong36_ phong40_ phong53_ phong57_ phong67_',
  '_S_CUS_0xa4011041___A_OFF_____NORMEXP16___VTC_': 'phong20_ phong21_ phong23_ phong25_ phong26_ phong27_ phong28_',
  '_S_CUS_0xa3c01901__A_AB____NORMEXP16___VTC_': 'gomi_phong16_ gomi_phong17_ gomi_phong18_ phong16_ phong17_ phong18_',
  '_S_CUS_0xa2001001___A_AB__NORMEXP16___VTC_': 'phong6 phong21_ phong29_ phong75_ phong76_ phong89_',
  '_S_CUS_0xa2011001______NORMEXP16___VTC__A_AB': 'phong26 phong60 phong61 phong62 phong63 phong65',
  '_S_CUS_0xa4011001___AT_GREATER128___NORMEXP16___VTC_': 'bg_phong26 bg_phong61 bg_phong69 phong26 phong61 phong69',
  '_S_CUS_0xa4031041___AT_GREATEREQUAL128___NORMEXP16___VTC_': 'phong109_ phong115_ phong125_ phong145_ phong146_ phong147_',
  '_S_CUS_0xe2041001__A_ADD____VTC_': 'phong3 phong41 phong42 phong47 phong49 phong50',
  '_S_CUS_0xa4001001___A_OFF_____NORMEXP16___VTC_': 'Dome04_ phong3 phong22 phong25 phong38 phong41',
  '_S_CUS_0xa4011001___NORMEXP16___VTC_': 'heyho01_ heyho02_ phong6_ phong25_ phong31_ phong41_',
  '_S_CUS_0xa2001001___NORMEXP16___VTC_1': 'phong2_ phong5_ phong7_ phong8_ phong9_ phong11_',
  '_S_CUS_0xa2010001__A_OFF__NORMEXP16_': 'phong32 phong34 phong35 phong36 phong37 phong45',
  '_S_CUS_0xa3c01081___A_ADD_____NORMEXP16___VTC_': 'gomi_phong14_ phong10 phong12 phong14_ phong92',
  '_S_CUS_0xa2001001__A_AB_____NORMEXP16___VTC_': 'phong20 phong23 phong46 phong71 phong72',
  '_S_CUS_0xa6081005___A_OFF_____NORMEXP16___VTC_': 'bell_phong1_ irukaB_ phong1_ XDolpic_irukaB_ Z_phong1_',
  '_S_CUS_0xa2011041___A_OFF_____NORMEXP16___VTC_': 'phong70 phong73 phong91 phong96 phong97',
  '_S_CUS_0xa4011041_____NORMEXP16___VTC_': 'phong14 phong15 phong16 phong20 phong21',
  '_S_CUS_0xa4011041___A_OFF__VTC_1': 'phong48 phong49 phong50 phong51 phong52',
  '_S_CUS_0xa3805101___NORMEXP16___VTC__A_AB': 'phong10_ phong18_ phong24_ phong32_',
  '_S_CUS_0xa4011101___VTC_A_AB': 'bg_phong213_ bg_phong219_ phong213_ phong219_',
  '_S_CUS_0xa4011001_____NORMEXP16___VTC_': 'kuukou_ phong13_ phong39_ XDolpic_kuukou_',
  '_S_CUS_0xa2001001___NORMEXP16___VTC__A_AB': 'phong13_ phong17_ phong19_ phong98_',
  '_S_CUS_0xa4011001__1_A_AB__VTC_': 'bg_phong19 bg_phong24 phong19 phong24',
  '_S_CUS_0xa4031001___AT_GREATER128___NORMEXP16___VTC_': 'bg_phong79 bg_phong94 phong79 phong94',
  '_S_CUS_0xa6101045___A_OFF_____NORMEXP16___VTC_': 'phong5 phong6 phong37 phong45',
  '_S_CUS_0xa2001001___A_OFF__NORMEXP16___VTC_': 'lambert2_ phong2_ phong13_ phong16_',
  '_S_CUS_0xa4011001_______NORMEXP16___VTC_': 'BsCoM_02_ BsCoM_09_ window_ XDolpic_window_',
  '_S_CUS_0xa5c11001_____1__NORMEXP16___VTC__A_AB': 'phong91 phong94 phong97',
  '_S_CUS_0xb0201000_______VTC___NORMOFF__A_AB': 'phong17_ phong18_ phong19_',
  '_S_CUS_0xa2001181___A_ADD______VTC__NORMEXP16___CULLNONE': 'phong21_co_laser1_ phong22_co_laser3_ phong23_Redlaser1_',
  '_S_CUS_0xa3e01181___AT_ZWRITE_OFF___A_ADD__NORMEXP16___VTC___A_ADD_': 'phong16_ phong26_ phong27_scale_01_',
  '_S_CUS_0xa4031041___AT_GREATER128___NORMEXP16___VTC_': 'phong62_ phong100_ phong105_',
  '_S_CUS_0xa4031041___AT_GREATEREQUAL128___CULLNONE__NORMEXP16___VTC_': 'phong112_ phong116_ phong129_',
  '_S_CUS_0xa4011901___A_AB_____NORMEXP16___VTC_': 'bg_phong32_ phong0_ phong32_',
  '_S_CUS_0xa2011001___A_AB__VTC_': 'phong12 phong26 phong30',
  '_S_CUS_0xa2001001___A_AB__VTC_': 'phong37 phong38 phong39',
  '_S_CUS_0xa2011001___A_AB____NORMEXP16___VTC_': 'phong9 phong11 phong14',
  '_S_CUS_0xa4001001______NORMEXP16___VTC__AT_GREATER128_': 'phong8 phong24 phong32',
  '_S_CUS_0xa4011001___AT_GREATER100___CULLNONE____VTC_': 'phong33 phong35 phong64',
  '_S_CUS_0xa2011081___A_ADD_____NORMEXP16___VTC_': 'phong2 phong28 phong33',
  '_S_CUS_0xa2001081___A_ADD_____NORMEXP16___VTC_': 'phong1 phong5 phong100',
  '_S_CUS_0xa2001981___A_ADD__NORMEXP16___VTC___A_ADD_': 'phong0_ phong1_ phong59',
  '_S_CUS_0xa2001001___NORMEXP16___VTC_': 'phong0_ phong6_ phong33_',
  '_S_CUS_0xa6081005___NORMEXP16___VTC_': 'phong4_ phong5_ phong6_',
  '_S_CUS_0xa2001041_____NORMEXP16___VTC_': 'phong1 phong3_ phong34_',
  '_S_CUS_0xa4031041___A_OFF__NORMEXP16___VTC_': 'phong122_ phong134_ phong137_',
  '_S_CUS_0xa2000001___NORMEXP16_': 'phong24_ phong25_ phong29_',
  '_S_CUS_0xa2001041___NORMEXP16___VTC_1': 'phong1_ phong3_ phong4_',
  '_S_CUS_0xa2011041___A_OFF___1__NORMEXP16___VTC_': 'phong68 phong94 phong95',
  '_S_CUS_0xa6081005_____NORMEXP16___VTC_1': 'bell_shine_ shine_ Z_shine_',
  '_S_CUS_0xa2001001_______VTC_AT_GREATER192_': 'phong5 phong6 phong9',
  '_S_CUS_0xa2011001___AT_GREATER128___NORMEXP16___VTC_2': 'phong4 phong87_',
  '_S_CUS_0xa2011001___AT_GREATER128___NORMEXP16___VTC_1': 'phong4 phong87_',
  '_S_CUS_0xa3c01081___A_ADD_AT_ZWRITE_OFF__NORMEXP16___VTC_': 'ashiba_effect_jet_03_ jet_03_',
  '_S_CUS_0xa2001181___A_ADD__AT_ZWRITE_OFF_____NORMEXP16___VTC_': 'ashiba_effect_jet_02_ jet_02_',
  '_S_CUS_0xa2011201___A_ADD_____NORMEXP16___VTC__AT_ZWRITE_OFF': 'target02a_ target03_',
  '_S_CUS_0xa2001181___A_ADD_____NORMEXP16___VTC_': 'phong24_Redlaser2_ waku_',
  '_S_CUS_0xa3c01081___NORMEXP16___VTC___A_ADD__AT_ZWRITE_OFF': 'phong35_ phong54_',
  '_S_CUS_0xa2001181___NORMEXP16___VTC___A_ADD__AT_ZWRITE_OFF': 'phong23_ phong29_',
  '_S_CUS_0xa2001181___A_ADD_AT_ZWRITE_OFF__NORMEXP16___VTC_': 'phong32_ phong33_',
  '_S_CUS_0xa3c01001___A_AB___NORMOFF_____NORMEXP16___VTC_': 'phong41_ phong42_',
  '_S_CUS_0xa2001101_____NORMEXP16___VTC__A_AB': 'phong11_ phong15_',
  '_S_CUS_0xa2001101___NORMEXP16___VTC__A_AB': 'phong13_ phong17_',
  '_S_CUS_0xa3c01181_______NORMEXP16___VTC____AT_ZWRITE_OFF_A_ADD': 'es_smoke_ es_smoke_02_',
  '_S_CUS_0xa4011101___A_OFF_____NORMEXP16___VTC_': 'bg_phong73 phong73',
  '_S_CUS_0xa4011101___VTC_': 'bg_phong215_ phong215_',
  '_S_CUS_0xa4011101___A_AB__VTC_': 'bg_phong3_ phong3_',
  '_S_CUS_0xaa415609___A_AB___1__1__NORMEXP16___VTC_': 'bg_phong89 phong89',
  '_S_CUS_0xa4011101___A_AB___NORMEXP16___VTC_': 'bg_phong72 phong72',
  '_S_CUS_0x92c01101___A_ADD_____NORMEXP16___VTC_': 'phong28_ phong29_',
  '_S_CUS_0xa3c01901__A_AB____NORMEXP16___VTC_1': 'gomi_phong18_ phong18_',
  '_S_CUS_0xa3c01901___6__NORMEXP16___VTC__A_AB': 'gomi_phong10_ phong10_',
  '_S_CUS_0xa3c01901___4__NORMEXP16___VTC__A_AB': 'gomi_phong9_ phong9_',
  '_S_CUS_0xa2001901___A_AB_____NORMEXP16___VTC_': 'phong4 phong9',
  '_S_CUS_0xa2011001___A_AB_____NORMEXP16___VTC_': 'phong17 phong92',
  '_S_CUS_0xa2001001___A_AB_____NORMEXP16___VTC_': 'phong24_ phong53',
  '_S_CUS_0xa4011041___A_AB__VTC_': 'phong53 phong58',
  '_S_CUS_0xa2001001___A_AB____NORMEXP16___VTC_': 'phong40 phong101',
  '_S_CUS_0xa4011001___A_AB____NORMEXP16___VTC_': 'phong58 phong62',
  '_S_CUS_0xa4011001___A_AB__NORMEXP16___VTC_': 'itaYukaAlpha_ XDolpic_itaYukaAlpha_',
  '_S_CUS_0xa3805901___NORMEXP16___VTC__A_AB': 'phong12_ phong15_',
  '_S_CUS_0xa4011001____NORMEXP16___VTC__A_AB': 'XDolpic_yamaAlpha_ yamaAlpha_',
  '_S_CUS_0xa4031041___AT_GREATER128___CULLNONE_____NORMEXP16___VTC_': 'phong79_ phong81_',
  '_S_CUS_0xa4011001___A_OFF__NORMEXP16___VTC__AT_GREATER50_': 'XDolpic_yane_ yane_',
  '_S_CUS_0xa2011001___A_OFF____NORMEXP16___VTC__AT_GREATER128_': 'phong43 phong69',
  '_S_CUS_0xa2001081__A_ADD_____NORMEXP16___VTC_': 'phong1 phong99',
  '_S_CUS_0xa2001981___A_ADD___NORMEXP16___VTC_': 'phong3_ phong29_',
  '_S_CUS_0xa2001981___NORMEXP16___VTC___A_ADD_': 'phong28_ phong34_',
  '_S_CUS_0xa4001981_____NORMEXP16___VTC___A_ADD_': 'bg_phong22_ phong22_',
  '_S_CUS_0xa2415009___A_OFF_____NORMEXP16___VTC_': 'phong0 phong27',
  '_S_CUS_0xa2001041___A_OFF_____NORMEXP16___VTC_': 'phong44 phong74_',
  '_S_CUS_0xa2415009___NORMEXP16___VTC_': 'phong12_ Shaft01_',
  '_S_CUS_0xa3815941___NORMEXP16___VTC_': 'phong8_ phong14_',
  '_S_CUS_0xa4031001___A_OFF____NORMEXP16___VTC_': 'bg_phong90 phong90',
  '_S_CUS_0xa4011041____VTC_': 'phong67 phong68',
  '_S_CUS_0xa2001901_____NORMEXP16___VTC_': 'phong7 phong17_',
  '_S_CUS_0xa4001001_____NORMEXP16___VTC_': 'phong1_ phong36',
  '_S_CUS_0xa2011041_____NORMEXP16___VTC_': 'phong20_ phong21_',
  '_S_CUS_0xa5c11001_______NORMEXP16___VTC_': 'sabal1 sabal2',
  '_S_CUS_0xa2000001___A_OFF_____NORMEXP16_': 'sky XDolpic_sky',
  '_S_CUS_0xa4011041___A_OFF_____NORMEXP16___VTC_1': 'phong4_ phong6_',
  '_S_CUS_0xa2000000___NORMEXP16_': 'phong39_ phong44_',
  '_S_CUS_0xa4011001___NORMEXP16___VTC__A_OFF_': 'phong22_ phong23_',
  '_S_CUS_0xa2011001___A_AB_AT_ZWRITE_OFF__NORMEXP16___VTC_': 'sunaAlpha_ XDolpic_sunaAlpha_',
  '_S_CUS_0xa4001001____VTC__NORMEXP16___CULLNONE': 'phong0_ phong1_',
  '_S_CUS_0xa2001001_______VTC__CULLNONE_AT_GREATER192_': 'phong8',
  '_S_CUS_0xa2001001__2____VTC__AT_GREATER192_': 'phong14',
  '_S_CUS_0xa5c11001___1__NORMEXP16___VTC__A_AB': 'phong29',
  '_S_CUS_0xa3c11101___A_AB___NORMOFF_____NORMEXP16___VTC_': 'phong1',
  '_S_CUS_0xa3c11101___A_ADD___NORMOFF_____NORMEXP16___VTC_': 'phong1',
  '_S_CUS_0xa3c01081__NORMEXP16___VTC___A_ADD__AT_ZWRITE_OFF': 'phong17',
  '_S_CUS_0xa3c01081___NORMEXP16___VTC____A_ADD': 'ship_stg03c_',
  '_S_CUS_0xa693564d___A_OFF_____NORMEXP16___VTC_2': 'station06_',
  '_S_CUS_0xa3c11001____NORMEXP16___VTC__AT_ZWRITE_OFF_A_AB': 'creen_',
  '_S_CUS_0xa3c11901___A_AB___AT_ZWRITE_OFF_____NORMEXP16___VTC_': 'phong1_itakumo1_',
  '_S_CUS_0xa2001101_____NORMEXP16___VTC_': 'M_sky1_bg1_',
  '_S_CUS_0xa2001101___A_AB_____NORMEXP16___VTC_': 'M_sky1_',
  '_S_CUS_0xa2011101___A_AB__NORMEXP16___VTC_': 'M_sky1_bg2_',
  '_S_CUS_0xa3c11101___A_AB_AT_ZWRITE_OFF__NORMEXP16___VTC_': 'M_itakumo3_',
  '_S_CUS_0xe2041101___A_ADD___CULLNONE___AT_ZWRITE_OFF_____VTC_': 'laserMat_',
  '_S_CUS_0xe2041101___CULLNONE___A_ADD___AT_ZWRITE_OFF_____VTC_': 'laserWave_',
  '_S_CUS_0xa2011201___A_ADD__NORMEXP16___VTC__AT_ZWRITE_OFF': 'target02_',
  '_S_CUS_0xb0201000___A_ADD______VTC_AT_ZWRITE_OFF': 'warning_',
  '_S_CUS_0xb0201000______VTC_A_AB': 'wngMesh__',
  '_S_CUS_0xe2041101___A_ADD___CULLNONE_____VTC__AT_ZWRITE_OFF': 'jet_01_',
  '_S_CUS_0xe2041101___A_ADD___CULLNONE_AT_ZWRITE_OFF_____VTC_': 'phong_',
  '_S_CUS_0xa3c11001_____NORMEXP16___VTC__A_AB': 'phong56_',
  '_S_CUS_0xa5c11001___A_AB___NORMEXP16___VTC_': 'phong7',
  '_S_CUS_0xa5c11001___A_AB____NORMEXP16___VTC_AT_ZWRITE_OFF': 'phong14',
  '_S_CUS_0xa5c11001_______NORMEXP16___VTC__A_AB': 'phong89',
  '_S_CUS_0xa5c01081___A_ADD__NORMEXP16___VTC___A_ADD_': 'phong9',
  '_S_CUS_0xa5c11001___NORMEXP16___VTC__A_AB_': 'phong100_',
  '_S_CUS_0xb0201000___NORMOFF___VTC_': 'phong52_',
  '_S_CUS_0xa2013303_______NORMEXP16___VTC___TANGENT___BINORMAL__A_OFF': 'phong28',
  '_S_CUS_0xa3c01181___NORMEXP16___VTC___A_ADD__AT_ZWRITE_OFF': 'phong40_',
  '_S_CUS_0xa2013303_____NORMEXP16___VTC___TANGENT___BINORMAL_': 'phong57_',
  '_S_CUS_0xa2001101___A_AB__NORMEXP16___VTC_': 'phong46_',
  '_S_CUS_0xa5c11001______NORMEXP16___VTC_': 'phong1',
  '_S_CUS_0xa3c01081____A_ADD___VTC_AT_ZTEST_OFF_': 'phong6_',
  '_S_CUS_0xa2013303___A_AB__NORMEXP16___VTC___TANGENT___BINORMAL_': 'phong22_',
  '_S_CUS_0xa2003303___NORMEXP16___VTC___TANGENT___BINORMAL__A_AB': 'phong13_',
  '_S_CUS_0xa2003303____TANGENT_A_AB__VTC__NORMEXP16__AT_ZWRITE_OFF': 'phong0_',
  '_S_CUS_0xa3e01181___A_ADD_AT_ZWRITE_OFF_____NORMEXP16___VTC_': 'phong55_',
  '_S_CUS_0xa3c81105___NORMEXP16___VTC__A_AB': 'phong35_',
  '_S_CUS_0xa3cc1105___A_AB_AT_ZWRITE_OFF__NORMEXP16___VTC_': 'phong40_',
  '_S_CUS_0xb0201100___VTC___NORMOFF__A_AB_AT_ZWRITE_OFF': 'phong27_',
  '_S_CUS_0xa2001101__A_AB__VTC__NORMEXP16___CULLNONE_AT_ZWRITE_OFF': 'Kaze1_',
  '_S_CUS_0xb0201000___VTC___NORMOFF__AT_ZWRITE_OFF_A_ADD': 'NijiColor_',
  '_S_CUS_0xa2001181___NORMOFF__A_ADD___AT_ZWRITE_OFF__NORMEXP16___VTC_': 'phong34_',
  '_S_CUS_0xa3c01081___A_ADD__NORMEXP16___VTC___A_ADD_': 'phong31_',
  '_S_CUS_0xa3c01901___NORMEXP16___VTC_A_AB_AT_ZWRITE_OFF': 'tatsumaki3_',
  '_S_CUS_0xb0201000__A_AB__VTC__CULLNONE_AT_ZWRITE_OFF': 'Dobon1_',
  '_S_CUS_0xa3c01001___NORMOFF__A_AB__NORMEXP16___VTC_': 'phong23_',
  '_S_CUS_0xa3c01001___A_AB___NORMOFF___NORMEXP16___VTC_': 'phong46_',
  '_S_CUS_0xa3c01001_____NORMOFF___NORMEXP16___VTC_1': 'phong46_',
  '_S_CUS_0xe2a01109___2___1__1__VTC_': 'phong45_',
  '_S_CUS_0xa3e01181___A_ADD__AT_ZWRITE_OFF__NORMEXP16___VTC_': 'phong54_',
  '_S_CUS_0xa3c01001___A_AB___NORMOFF__AT_ZWRITE_OFF____NORMEXP16___VTC_': 'phong43_',
  '_S_CUS_0xb0201000___A_AB_____VTC___NORMOFF_': 'phong8',
  '_S_CUS_0xb0201000__A_ADD_____VTC___NORMOFF_': 'phong7',
  '_S_CUS_0xa2001141___A_OFF_____NORMEXP16___VTC_': 'phong81_',
  '_S_CUS_0xb0201100___NORMOFF__A_ADD__VTC_': 'phong27_',
  '_S_CUS_0xa2001101___A_ADD__NORMEXP16___VTC_': 'phong14_',
  '_S_CUS_0xa2001101___NORMEXP16___VTC_': 'phong18_',
  '_S_CUS_0xa2001141_____NORMEXP16___VTC_': 'phong84_',
  '_S_CUS_0xa2011101___A_ADD___VTC__NORMEXP16___CULLNONE': 'co_laser2_',
  '_S_CUS_0xa2001181_______NORMEXP16___VTC____A_ADD': 'phong25_Redlaser3_',
  '_S_CUS_0xa2011101___A_OFF_____NORMEXP16___VTC_': 'phong6_',
  '_S_CUS_0xa2011101_______NORMEXP16___VTC_': 'sea2_',
  '_S_CUS_0xa2011101___A_AB_____NORMEXP16___VTC_': 'Base_cloud_03_',
  '_S_CUS_0xa3c11001___AT_ZWRITE_OFF_A_AB_____NORMEXP16___VTC_': 'cloud003_',
  '_S_CUS_0xa3c11001___A_AB___NORMOFF___NORMEXP16___VTC_': 'phong1_002_',
  '_S_CUS_0xa3c01201___NORMOFF__A_AB_____NORMEXP16___VTC_': 'phong8_OUT2_',
  '_S_CUS_0xa3c01181______NORMEXP16___VTC____A_ADD': 'fire_IN_',
  '_S_CUS_0xa3c11001___NORMOFF__A_AB_AT_ZWRITE_OFF__NORMEXP16___VTC_': 'phong7_',
  '_S_CUS_0xa3c01181___A_ADD_____NORMEXP16___VTC__AT_ZWRITE_OFF': 'phong1_m3_',
  '_S_CUS_0xa3c01081___AT_ZWRITE_OFF___A_ADD___NORMEXP16___VTC_': 'phong14_JET_nozle_JetFire_',
  '_S_CUS_0xa5c01081___A_ADD_AT_ZWRITE_OFF_____NORMEXP16___VTC_': 'phong13_JET_nozle_JetFire2_',
  '_S_CUS_0xa5c01181______A_ADD__VTC__NORMEXP16___CULLNONE_AT_ZWRITE_OFF': 'JET_BOOST_',
  '_S_CUS_0xa2001181___A_ADD__NORMEXP16___VTC_': 'phong46',
  '_S_CUS_0xa3c11001__NORMEXP16___VTC__A_ADD_': 'phong41_',
  '_S_CUS_0xa3c11001___NORMEXP16___VTC_A_ADD_': 'phong38_',
  '_S_CUS_0xa3c11101___A_ADD___VTC__NORMEXP16_': 'phong20_',
  '_S_CUS_0xa3c11101_____A_ADD__VTC__NORMEXP16_': 'phong23_',
  '_S_CUS_0xaa415049____A_AB___NORMEXP16___VTC_': 'phong44_',
  '_S_CUS_0xa5c11041___A_AB____NORMEXP16___VTC_': 'phong43_',
  '_S_CUS_0xaa415049___3___A_AB___NORMEXP16___VTC_': 'phong44_',
  '_S_CUS_0xa5c11041___AT_ONE__A_AB____NORMEXP16___VTC_': 'phong43_',
  '_S_CUS_0xa5c11041___AT_GREATER128_A_AB____NORMEXP16___VTC_': 'phong43_',
  '_S_CUS_0xa3c01901___A_AB___NORMEXP16___VTC_': 'phong29_',
  '_S_CUS_0xa3c01901__A_AB__1__NORMEXP16___VTC_': 'phong6_',
  '_S_CUS_0xa3c11001__2_____NORMEXP16___VTC__AT_GREATER192_': 'phong0',
  '_S_CUS_0xa4011101___A_AB__NORMEXP16___VTC_': 'umi1_',
  '_S_CUS_0xa3c11101___A_AB___AT_ZWRITE_OFF_____NORMEXP16___VTC_': 'M_itakumo1_',
  '_S_CUS_0xa2001181_____NORMEXP16___VTC___A_ADD_': 'phong0_',
  '_S_CUS_0xa2001101_____VTC__A_AB_': 'phong11_',
  '_S_CUS_0xa4415049___A_AB_____NORMEXP16___VTC_': 'phong1_',
  '_S_CUS_0xa2001041___A_AB_____NORMEXP16___VTC_': 'phong35',
  '_S_CUS_0xa4001041___A_AB_____NORMEXP16___VTC_': 'phong29',
  '_S_CUS_0xa4001001___A_AB____NORMEXP16___VTC_': 'phong49',
  '_S_CUS_0xa2010001__A_AB': 'phong0',
  '_S_CUS_0xa4001001___NORMEXP16___VTC__A_AB': 'phong0_',
  '_S_CUS_0xa2001041___NORMEXP16___VTC__A_AB': 'phong14_',
  '_S_CUS_0xa4011041_______NORMEXP16___VTC__A_AB': 'amiB_',
  '_S_CUS_0xa4415049_______NORMEXP16___VTC__A_AB': 'phong1_',
  '_S_CUS_0xa4011001_______NORMEXP16___VTC__A_AB': 'kamome_',
  '_S_CUS_0xa4011001___VTC__A_AB': 'phong212_',
  '_S_CUS_0xa4011041____NORMEXP16___VTC__A_AB': 'phong0_',
  '_S_CUS_0xa2001001____NORMEXP16___VTC__A_AB': 'phong6_',
  '_S_CUS_0xa4021001_______NORMEXP16___VTC_1_A_AB': 'phong14_',
  '_S_CUS_0xa4031041___CULLNONE_AT_GREATER128___NORMEXP16___VTC_': 'phong39_',
  '_S_CUS_0xa4031041___CULLNONE_AT_GREATER128_____NORMEXP16___VTC_': 'phong83_',
  '_S_CUS_0xa2011081___A_ADD___CULLNONE_AT_ZWRITE_OFF__NORMEXP16___VTC_': 'gunflash_',
  '_S_CUS_0xa2001001___AT_GREATER128___NORMEXP16___VTC_': 'phong8',
  '_S_CUS_0xa4001041___AT_GREATER128___NORMEXP16___VTC_': 'phong52_',
  '_S_CUS_0xa2001001___NORMEXP16___VTC__AT_GREATER128_': 'phong9_',
  '_S_CUS_0xa2001041___NORMEXP16___VTC__AT_GREATER128_': 'phong12_',
  '_S_CUS_0xa4011001_______NORMEXP16___VTC__AT_GREATER128_': 'phong33',
  '_S_CUS_0xa4011001______VTC_AT_GREATER128_': 'phong15_',
  '_S_CUS_0xa2001001___A_ADD_____NORMEXP16___VTC_': 'jet_04_',
  '_S_CUS_0xa4011981___A_ADD_____NORMEXP16___VTC_': 'phong13',
  '_S_CUS_0xa2011981___A_ADD_____NORMEXP16___VTC_': 'phong8',
  '_S_CUS_0xa2201981___A_ADD_____NORMEXP16___VTC_': 'phong16_',
  '_S_CUS_0xa2201981___A_ADD___NORMEXP16___VTC_': 'phong7_',
  '_S_CUS_0xe2041001___A_ADD_____VTC_': 'phong2',
  '_S_CUS_0xe2041001__A_ADD__VTC_': 'phong25_',
  '_S_CUS_0xa2011081___A_ADD__NORMEXP16___VTC___A_ADD_': 'phong7',
  '_S_CUS_0xa2101045___A_OFF_____NORMEXP16___VTC_': 'XDolpic_phong1_',
  '_S_CUS_0xa2101005___A_OFF_____NORMEXP16___VTC_': 'phong0_',
  '_S_CUS_0xa6091005___A_OFF_____NORMEXP16___VTC_': 'Bay02_',
  '_S_CUS_0xa2001901___A_OFF_____NORMEXP16___VTC_': 'phong9',
  '_S_CUS_0xa6101005___A_OFF_____NORMEXP16___VTC_': 'phong7',
  '_S_CUS_0xa2001001___A_OFF_____NORMEXP16___VTC_': 'lambert2_',
  '_S_CUS_0xa2011021___A_OFF_____NORMEXP16___VTC_': 'phong431',
  '_S_CUS_0xa4021001___A_OFF_____NORMEXP16___VTC_': 'phong14_',
  '_S_CUS_0xa2011061___NORMEXP16___VTC_': 'phong48_',
  '_S_CUS_0xa4011041___NORMEXP16___VTC_': 'phong18_',
  '_S_CUS_0xa2011000___NORMEXP16___VTC_': 'eff_',
  '_S_CUS_0xa4415049___NORMEXP16___VTC_': 'phong32_',
  '_S_CUS_0xa6101045___NORMEXP16___VTC_': 'phong0_',
  '_S_CUS_0xa6111045___A_OFF____NORMEXP16___VTC_': 'phong1',
  '_S_CUS_0xa2001901___A_OFF____NORMEXP16___VTC_': 'phong10',
  '_S_CUS_0xa2011001____VTC_': 'phong4',
  '_S_CUS_0xa2001001___A_OFF__VTC_': 'phong36',
  '_S_CUS_0xab809901_____NORMEXP16___VTC_': 'phong48_',
  '_S_CUS_0xab819901_____NORMEXP16___VTC_': 'phong55_',
  '_S_CUS_0xa3815941_____NORMEXP16___VTC_': 'phong13_',
  '_S_CUS_0xa2415009_____NORMEXP16___VTC_': 'phong33_',
  '_S_CUS_0xa3805901_____NORMEXP16___VTC_': 'phong3_',
  '_S_CUS_0xa2031001_____NORMEXP16___VTC_': 'phong96',
  '_S_CUS_0xa4031041_____NORMEXP16___VTC_': 'phong77_',
  '_S_CUS_0xa4415009_____NORMEXP16___VTC_': 'phong21_',
  '_S_CUS_0xa2011061___A_OFF__NORMEXP16___VTC_': 'phong19',
  '_S_CUS_0xa2001001_____VTC_': 'phong31',
  '_S_CUS_0xa4011041____NORMEXP16___VTC_': 'phong2_',
  '_S_CUS_0xa2001901___NORMEXP16___VTC_1': 'phong11_',
  '_S_CUS_0xa4001001___A_OFF_NORMEXP16___VTC_': 'phong45',
  '_S_CUS_0xa2001901___A_OFF___NORMEXP16___VTC_': 'phong10',
  '_S_CUS_0xa4001001___A_OFF___1__NORMEXP16___VTC_': 'phong43',
  '_S_CUS_0xa2001041___A_OFF___1__NORMEXP16___VTC_': 'phong24_',
  '_S_CUS_0xa4031041___A_OFF___1__NORMEXP16___VTC_': 'phong14_',
  '_S_CUS_0xa4001001___A_OFF____NORMEXP16___VTC_1': 'phong0',
  '_S_CUS_0xa2000001___A_OFF__NORMEXP16_': 'dummy_',
  '_S_CUS_0xa4011001___A_OFF__VTC_1': 'phong41',
  '_S_CUS_0xa2011001___A_OFF__VTC_1': 'phong5',
  '_S_CUS_0xa5c11001_____1__NORMEXP16___VTC_': 'phong91',
  '_S_CUS_0xa2001001___NORMEXP16___VTC_2': 'phong8_',
  '_S_CUS_0xa2001901___NORMEXP16___VTC_2': 'phong11_',
  '_S_CUS_0xa2001001___1__NORMEXP16___VTC_': 'phong40_',
  '_S_CUS_0xa4011001_____VTC_1': 'phong26_',
  '_S_CUS_0xa4011001___A_OFF__VTC_2': 'phong8',
  '_S_CUS_0xa2011001___A_OFF__VTC_2': 'phong5',
  '_S_CUS_0xa2001001___A_AB_AT_ZWRITE_OFF__NORMEXP16___VTC_': 'phong36',
  '_S_CUS_0xa2001901___A_AB_AT_ZWRITE_OFF__NORMEXP16___VTC_': 'phong28_',
  '_S_CUS_0xa2011000___NORMEXP16___VTC__A_AB_AT_ZWRITE_OFF': 'phong0_',
  '_S_CUS_0xa2011001____VTC__A_AB_AT_ZWRITE_OFF': 'shadowpoly',
  '_S_CUS_0xa4011001____VTC__A_AB_AT_ZWRITE_OFF': 'phong9',
  '_S_CUS_0xa2011001___A_AB__VTC__AT_ZWRITE_OFF': 'phong37',
  '_S_CUS_0xa2001001___A_AB__NORMEXP16___VTC__AT_ZWRITE_OFF': 'phong38_',
  '_S_CUS_0xa4011001_______NORMEXP16___VTC__AT_GREATER125_': 'kamome_',
  '_S_CUS_0xa3805981___A_ADD_AT_ZWRITE_OFF__NORMEXP16___VTC_': 'phong14_',
  '_S_CUS_0xa6081085___A_ADD_AT_ZWRITE_OFF__NORMEXP16___VTC_': 'phong1',
  '_S_CUS_0xa2011081___A_ADD___AT_ZWRITE_OFF_____NORMEXP16___VTC_': 'phong52',
  '_S_CUS_0xa2001001___A_ADD_____NORMEXP16___VTC__AT_ZWRITE_OFF': 'jet_03_',
  '_S_CUS_0xa2011001___A_OFF___CULLNONE_____NORMEXP16___VTC_': 'phong42',
  '_S_CUS_0xa4031041___A_OFF___CULLNONE_____NORMEXP16___VTC_': 'phong84_',
  '_S_CUS_0xa4011041___A_OFF___CULLNONE__NORMEXP16___VTC_1': 'phong18_',
  '_S_CUS_0xa2011501___A_AB___CULLNONE_AT_ZWRITE_OFF__NORMEXP16___VTC_': 'phong20_',
};
if (typeof module !== 'undefined') module.exports = { TEXTURES, MATERIALS }; G.S4N = { TEXTURES, MATERIALS };
})(typeof globalThis !== 'undefined' ? globalThis : this);
