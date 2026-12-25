/**
 * Hand-maintained facts that Google's public store pages do not expose.
 *  - sizeMb:         approximate download size (Google no longer lists one on the web)
 *  - editorsChoice:  our own pick of acclaimed titles, standing in for Google's badge
 *  - offline / multiplayer / controller: corrections where the listing text is silent or misleading
 * Values here override whatever `lib/normalize.ts` infers, in both mock and live mode.
 */
export interface Curated {
  offline?: boolean;
  multiplayer?: boolean;
  controller?: boolean;
  editorsChoice?: boolean;
  sizeMb?: number;
}

const yes = true;

export const CURATION: Record<string, Curated> = {
  // Action
  'com.innersloth.spacemafia': { sizeMb: 420 },
  'com.nekki.shadowfight': { sizeMb: 150 },
  'com.dts.freefireth': { sizeMb: 900 },
  'com.tencent.ig': { sizeMb: 1300 },
  'com.supercell.brawlstars': { sizeMb: 780, editorsChoice: yes },
  'com.noodlecake.altosadventure': { sizeMb: 95, editorsChoice: yes },
  'com.playdigious.deadcells.mobile': { sizeMb: 1200, editorsChoice: yes },
  'com.brotato.shooting.survivors.games.paid.android': { sizeMb: 180 },
  'com.thegamekitchen.blasphemousmobile': { sizeMb: 1100 },
  'com.slugdisco.pathogenic': { sizeMb: 350 },
  'com.scottgames.fivenightsatfreddys': { sizeMb: 75 },
  'com.kayac.draw_block_gladiator': { sizeMb: 110 },
  // Adventure
  'com.roblox.client': { sizeMb: 190, controller: yes },
  'com.miHoYo.GenshinImpact': { sizeMb: 25000, multiplayer: yes, editorsChoice: yes },
  'com.nianticlabs.pokemongo': { sizeMb: 260 },
  'com.and.games505.TerrariaPaid': { sizeMb: 210 },
  'com.playdead.limbo.full': { sizeMb: 105, controller: yes, editorsChoice: yes },
  'air.net.machinarium.Machinarium.GP': { sizeMb: 230, editorsChoice: yes },
  'com.mintrocket.drmobile': { sizeMb: 2600 },
  'air.com.RustyLake.RustyLakeHotel': { sizeMb: 60 },
  'com.adhoc.dispatch': { sizeMb: 5200 },
  // Arcade
  'com.kiloo.subwaysurf': { sizeMb: 190 },
  'com.robtopx.geometryjump': { sizeMb: 180 },
  'com.halfbrick.fruitninjafree': { sizeMb: 170, offline: yes },
  'com.halfbrick.jetpackjoyride': { sizeMb: 130 },
  'com.poncle.vampiresurvivors': { sizeMb: 520, controller: yes, editorsChoice: yes },
  'com.mojang.minecraftpe': { sizeMb: 820, controller: yes, editorsChoice: yes },
  'com.fundaygames.scritchyscratchy': { sizeMb: 140 },
  'com.JindoBlu.FourPlayers': { sizeMb: 85 },
  // Board
  'com.ludo.king': { sizeMb: 75, offline: yes },
  'com.chess': { sizeMb: 65 },
  'org.lichess.mobileV2': { sizeMb: 90, multiplayer: yes },
  'com.vitastudio.mahjong': { sizeMb: 160 },
  'com.MonsterCouch.Wingspan': { sizeMb: 640, editorsChoice: yes },
  'com.marmalade.tickettoride': { sizeMb: 850 },
  'com.direwolfdigital.root': { sizeMb: 560 },
  'com.strayfawnstudio.gambonanza': { sizeMb: 145 },
  // Card
  'com.matteljv.uno': { sizeMb: 310 },
  'com.playstack.balatro.android': { sizeMb: 120, offline: yes, controller: yes, editorsChoice: yes },
  'com.humble.SlayTheSpire': { sizeMb: 720, editorsChoice: yes },
  'solitaire.patience.card.games.klondike.free': { sizeMb: 70 },
  'jp.pokemon.pokemontcgp': { sizeMb: 340 },
  'com.devolverdigital.ReignsWitcher': { sizeMb: 380 },
  'com.trampolinetales.lbal': { sizeMb: 90, offline: yes },
  // Casino
  'com.ballytechnologies.quickhitslots': { sizeMb: 160 },
  'com.productmadness.cashmancasino': { sizeMb: 140 },
  'com.diamondlife.slots.vegas.free': { sizeMb: 150 },
  'slots.pcg.casino.games.free.android': { sizeMb: 135 },
  'com.sciplay.ultimatefirelink': { sizeMb: 180 },
  // Casual
  'com.king.candycrushsaga': { sizeMb: 95 },
  'com.playrix.gardenscapes': { sizeMb: 240 },
  'com.playrix.township': { sizeMb: 260 },
  'com.ea.game.pvz2_row': { sizeMb: 950 },
  'com.OskarStalberg.Townscaper': { sizeMb: 70, offline: yes },
  'com.adriaandejongh.hiddenfolks': { sizeMb: 190, editorsChoice: yes },
  'com.soulgame.minishoot.android': { sizeMb: 620 },
  'abfoc2.building2mobile': { sizeMb: 170 },
  'fun.toastie.app': { sizeMb: 65 },
  // Educational
  'com.tocaboca.tocalifeworld': { sizeMb: 720 },
  'org.pbskids.gamesapp': { sizeMb: 110 },
  'com.rvappstudios.abc_kids_toddler_tracing_phonics': { sizeMb: 60 },
  'com.teachyourmonstertoread.tmapp': { sizeMb: 280 },
  'com.netflix.kids': { sizeMb: 130 },
  'tech.ula.ogtrail': { sizeMb: 35 },
  // Music
  'com.youmusic.magictiles': { sizeMb: 145 },
  'com.amanotes.beathopper': { sizeMb: 150 },
  'me.funkin.fnf': { sizeMb: 680 },
  'com.rayark.cytus2': { sizeMb: 2300 },
  'com.sofarsogood.incredibox': { sizeMb: 125 },
  'com.fizzd.connectedworlds': { sizeMb: 330 },
  'com.hg.ohc': { sizeMb: 890 },
  // Puzzle
  'com.block.juggle': { sizeMb: 130 },
  'com.easybrain.sudoku.android': { sizeMb: 85 },
  'com.ustwo.monumentvalley': { sizeMb: 280, editorsChoice: yes },
  'com.ustwo.monumentvalley2': { sizeMb: 620, editorsChoice: yes },
  'com.FireproofStudios.TheRoom': { sizeMb: 195, editorsChoice: yes },
  'org.hempuli.baba': { sizeMb: 145, editorsChoice: yes },
  'com.mogdogblog.nnf': { sizeMb: 120 },
  'com.oakever.meowdoku': { sizeMb: 115 },
  'com.squareenixmontreal.lcgo': { sizeMb: 560, editorsChoice: yes },
  // Racing
  'com.fingersoft.hillclimb': { sizeMb: 90 },
  'com.gameloft.android.ANMP.GloftA9HM': { sizeMb: 3200, controller: yes },
  'com.fingersoft.hcr2': { sizeMb: 210 },
  'com.hutchgames.formularacing': { sizeMb: 260 },
  'brownmonster.app.game.rushrally3': { sizeMb: 270 },
  'com.vectorunit.silver.googleplay': { sizeMb: 125, controller: yes },
  'com.noodlecake.artofrally': { sizeMb: 1900, offline: yes, controller: yes },
  'com.martinmagni.drivemad': { sizeMb: 60 },
  // Role playing
  'com.chucklefish.stardewvalley': { sizeMb: 440, offline: yes, editorsChoice: yes },
  'com.plarium.raidlegends': { sizeMb: 1400 },
  'com.aspyr.swkotor': { sizeMb: 2400, offline: yes },
  'com.llc3909.papersplease': { sizeMb: 60, editorsChoice: yes },
  'com.BlackSaltGames.DREDGE': { sizeMb: 1500, offline: yes },
  'com.strayfawnstudio.dungeonclawlermobile': { sizeMb: 310 },
  'com.ilmfinity.evocreo_2': { sizeMb: 220 },
  'com.Friedemann.SlotsAndDaggers': { sizeMb: 95 },
  'com.square_enix.android_googleplay.FFVII': { sizeMb: 2100, offline: yes },
  // Simulation
  'com.studio27.MelonPlayground': { sizeMb: 140 },
  'it.rortos.realflightsimulator': { sizeMb: 480 },
  'nz.co.codepoint.minimetro': { sizeMb: 85, editorsChoice: yes },
  'com.drycactus.polybridge2': { sizeMb: 270 },
  'com.giantssoftware.fs26.google': { sizeMb: 1700, offline: yes },
  'com.xd.tabs.google': { sizeMb: 2200 },
  'com.mcolotto.magicresearchtwo': { sizeMb: 30, offline: yes },
  'com.tinybuild.restory': { sizeMb: 1600 },
  // Sports
  'com.miniclip.eightballpool': { sizeMb: 110 },
  'com.ea.gp.fifamobile': { sizeMb: 230 },
  'com.firsttouchgames.dls7': { sizeMb: 620 },
  'com.trueaxis.trueskate': { sizeMb: 145 },
  'com.BatoviGamesStudio.PixelCupSoccer19': { sizeMb: 160 },
  'com.tfgco.games.sports.free.tennis.clash': { sizeMb: 250 },
  'com.captaingames.golf': { sizeMb: 12 },
  'com.pgp.bybb01': { sizeMb: 420 },
  // Strategy
  'com.supercell.clashofclans': { sizeMb: 390 },
  'com.supercell.clashroyale': { sizeMb: 550, editorsChoice: yes },
  'com.ea.game.pvzfree_row': { sizeMb: 120 },
  'com.ninjakiwi.bloonstd6': { sizeMb: 380, editorsChoice: yes },
  'com.ironhidegames.android.kingdomrush4': { sizeMb: 1050, editorsChoice: yes },
  'com.doghowlgames.thronefall': { sizeMb: 540 },
  'com.ironhidegames.android.kingdomrush6.genesis': { sizeMb: 1150, offline: yes },
  'com.khg.doorkickers2': { sizeMb: 1350 },
  'ivysly.hustle': { sizeMb: 160 },
  // Trivia
  'com.etermax.preguntados.lite': { sizeMb: 130 },
  'com.unicostudio.braintest': { sizeMb: 115 },
  'com.timleg.quizPro': { sizeMb: 18 },
  'com.fanatee.keep': { sizeMb: 140 },
  'to.krillion.app': { sizeMb: 40 },
  'com.fullfat.textordie': { sizeMb: 105 },
  // Word
  'com.peoplefun.wordcross': { sizeMb: 180 },
  'com.fugo.wow': { sizeMb: 155 },
  'com.zynga.words3': { sizeMb: 190 },
  'com.agavegames.wordtiles': { sizeMb: 125 },
  'com.lulo.scrabble.classicwordsplus': { sizeMb: 25 },
  'com.teazel.crossword.full': { sizeMb: 30 },
  'in.playsimple.wordsearch': { sizeMb: 120 },
};
