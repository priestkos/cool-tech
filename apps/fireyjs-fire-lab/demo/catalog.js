// Camera anchors: target XYZ, radius, yaw, elevation, vertical field of view.
// The portfolio, URL router, inspector and film use the same scene IDs.
export const groups = [
  ['Hearth','Feuerstellen'], ['Small flames','Kleine Flammen'], ['Burners','Brenner'],
  ['Large fires','Großbrände'], ['Fantasy','Fantasie'], ['Metalwork','Metall'], ['Volcanic','Vulkanismus'], ['Propulsion','Antriebe']
]
function scene(id,group,en,de,stage,shot,time=3.19) {
  return Object.freeze({id,group,en,de,stage,shot,time})
}
export const catalog = [
  scene('campfire',0,'Campfire','Lagerfeuer','lake',[0,.47,0,3.18,-.116,.143,35],2.92),
  scene('embers',0,'Ember bed','Glutbett','lake',[0,.104,0,1.724,.49,.508,34],3.7),
  scene('brazier',0,'Fire bowl','Feuerschale','lake',[0,.605,0,3.14,.28,.18,35],4.83),
  scene('barrel',0,'Burn barrel','Feuertonne','yard',[0,.764,0,3.51,.35,.175,36],3.73),
  scene('torch',0,'Hand torch','Handfackel','yard',[0,.652,0,2.25,.36,.076,39],2.12),
  scene('sconce',0,'Wall torch','Wandfackel','wall',[0,.66,.2,2.11,.61,.094,37],6.82),
  scene('stove',0,'Wood stove','Kaminofen','wall',[0,.474,0,2.19,.43,.128,35],5.86),
  scene('spark',1,'Ignition spark','Zündfunke','bench',[0,.022,0,.108,-.14,.28,35],.114),
  scene('match',1,'Matchstick','Streichholz','desk',[.003,.036,0,.117,.23,.112,35],4.84),
  scene('lighter',1,'Pocket lighter','Feuerzeug','desk',[-.009,.037,0,.172,.37,.142,35],1.6),
  scene('candle',1,'Candle','Kerze','desk',[0,.083,0,.356,-.36,.183,35],2.72),
  scene('lamp',1,'Oil lantern','Öllampe','desk',[0,.146,0,.629,.34,.096,37],1.55),
  scene('gas',2,'Gas ring','Gasherd','bench',[0,.039,0,.381,.46,.441,34],4.42),
  scene('balloon',2,'Balloon burner','Ballonbrenner','air',[0,1.49,0,5.64,.275,-.37,51],2.13),
  scene('wall',3,'Wall of fire','Flammenwand','yard',[0,.914,0,7.83,.41,.162,41],5.59),
  scene('forest',3,'Forest fire','Waldbrand','forest',[-1.16,4.14,-.38,38.93,.683,.351,43],4.38),
  scene('city',3,'City fire','Stadtbrand','city',[0,5.4,0,51,-.53,.407,46],4.14),
  scene('dragon',4,'Dragon breath','Drachenfeuer','myth',[1.13,1.31,0,9.41,.349,.149,36],3.5),
  scene('magic',4,'Witchfire','Zauberfeuer','myth',[0,.51,0,2.56,.74,.24,35],3.82),
  scene('forge',5,'Coal forge','Schmiedefeuer','shop',[0,.79,0,2.41,.63,.319,34],4.6),
  scene('forging',5,'Hammer & anvil','Schmieden','shop',[0,.971,0,1.92,.34,.312,34],2.28),
  scene('temper',5,'Temper colours','Anlauffarben','shop',[0,.92,0,1.47,-.23,.54,31],4.38),
  scene('weld',5,'Arc welding','Schweißen','shop',[0,.863,0,.739,.47,.368,34],1.93),
  scene('melt',5,'Melting metal','Schmelzen','shop',[0,.89,0,1.43,.49,.79,35],4.33),
  scene('cast',5,'Metal casting','Metallguss','shop',[-.072,1.098,0,2.32,.741,.432,34],3.72),
  scene('lava',6,'Lava flow','Lavastrom','volcano',[0,.806,0,8.52,.438,.413,43],3.82),
  scene('magma',6,'Magma chamber','Magmakammer','volcano',[0,.506,0,8.99,.53,.452,39],2.15),
  scene('ash',6,'Pyroclastic flow','Pyroklastischer Strom','volcano',[0,7.44,1.38,46.6,-.881,.207,42],5.64),
  scene('afterburner',7,'Afterburner','Nachbrenner','flight',[1.52,-.088,0,9.63,.399,.113,34],1.7),
  scene('methalox',7,'Methalox engine','Methalox','flight',[1.54,-.07,0,10.03,.37,.143,34],3.08),
  scene('vacuum',7,'Vacuum nozzle','Vakuumdüse','flight',[1.16,0,0,12.6,.65,.107,33],2.82),
  scene('hall',7,'Hall thruster','Halltriebwerk','flight',[.42,0,0,2.63,.648,.117,35],3.51)
]
export const findScene = id=> catalog.find(s=>s.id===id) ?? catalog[0]
