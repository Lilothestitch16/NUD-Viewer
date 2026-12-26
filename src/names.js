// Names for textures whose picture is known, by checksum and size of the picture data: the .nut has none, so these were written by looking at each one.
// col: colour, nrm: normal map, env: reflection cube map.
(function (G) {
'use strict';
const TEXTURES = {
  // Delfino Plaza, regular and Omega
  '443BD13A_128x128': 'XDolpic_CreamWall_col', // 20000000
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
if (typeof module !== 'undefined') module.exports = { TEXTURES }; G.S4N = { TEXTURES };
})(typeof globalThis !== 'undefined' ? globalThis : this);
