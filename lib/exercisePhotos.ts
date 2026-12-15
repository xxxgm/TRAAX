/**
 * Real photos for cardio and sports, from Wikimedia Commons (free licences).
 * Values are Commons paths, shown as small thumbnails with a credit link.
 */
const P: Record<string, string> = {
  'outdoor-run': 'c/c3/London_Marathon_24.04.2016_-_DSC04997_%2826015726153%29.jpg',
  'trail-run': '5/52/Kilian.jpg',
  'running-treadmill': '9/95/Exercise_Treadmill_Convey_Motion.jpg',
  'incline-treadmill-walk': '9/95/Exercise_Treadmill_Convey_Motion.jpg',
  'sprint-intervals': '3/33/Usain_Bolt_2012_Olympics_1.jpg',
  cycling: 'd/d0/Cycliste_%C3%A0_place_d%27Italie-Paris_crop.jpg',
  'stationary-bike': '0/00/Fahrrad-Ergometer_01_KMJ.jpg',
  rowing: 'd/d8/Rowing_Machines.jpg',
  hiking: 'a/a9/Hiking_to_the_Ice_Lakes._San_Juan_National_Forest%2C_Colorado.jpg',
  walking: '0/0f/Women_walking_in_Hyderabad_street.jpg',
  elliptical: 'd/da/Elliptical_machine.jpg',
  'stair-climber': '2/27/Stair_stepper.webp',
  'jump-rope': 'f/f5/USMC-120214-M-MA421-157.jpg',
  swimming: '4/4a/Depart4x100.jpg',
  'hiit-circuit': 'f/f0/HIIT_Workout.jpg',
  'spinning-class': 'f/fa/Spin_Cycle_Indoor_Cycling_Class_at_a_Gym.JPG',
  'ski-erg': 'a/a3/CrossFit_workout_on_SkiErg_DSC1807.jpg',
  'mountain-biking': '1/1f/Alexandra_Engen_2012_London_Olympics_002.jpg',
  'open-water-swim': 'a/a1/Bold_and_the_Beautiful_swim.jpg',
  kayaking: '4/43/Woman_kayaking_on_a_turquoise_lake_%2851125937521%29.jpg',
  'stand-up-paddle': '4/43/J%C3%A9r%C3%A9my-Massi%C3%A8re_stand-up-paddle_biscarrosse-2.JPG',
  'inline-skating': '9/99/Wednesday_Night_Skate_NYC-WNS_NYC_2022-06-29-Skating_into_Manhattanhenge-IMG_2069-FRD.webm',
  'nordic-walking': '!6/6f/Nordic-Walking-naturale.jpg',
  rucking: '6/6a/The_Chilean_special_operations_team_begins_the_forced_march_event_of_Fuerzas_Comando_2011.jpg',
  triathlon: '0/0a/Paris2024_-_Triathlon_-_02_-_Pont_Alexandre_III.jpg',
  zumba: '6/63/Zumba_%288158431916%29.jpg',
  'step-aerobics': '8/86/Step_Aerobics_Class_at_a_Gym.JPG',
  'crossfit-wod': '0/05/Crossfit_%28200277073%29.jpeg',
  padel: '2/22/Multiple_Paddle_tennis_players_engage_in_a_lively_match_on_blue_courts_surrounded_by_lush_greenery.jpg',
  tennis: '9/94/2013_Australian_Open_-_Guillaume_Rufin.jpg',
  badminton: 'f/fd/Olympics_2012_Mixed_Doubles_Final.jpg',
  'table-tennis': '5/58/Mondial_Ping_-_Men%27s_Singles_-_Round_4_-_Kenta_Matsudaira-Vladimir_Samsonov_-_57.jpg',
  squash: '2/2b/Semifinal_Squash_SM_2021.jpg',
  pickleball: 'b/b6/Pickle_Pro_Tour_2025_2.jpg',
  'golf-18-holes': '6/6e/Golfer_swing.jpg',
  'golf-driving-range': 'b/b0/Riverwalk_Golf_Club_Driving_range.jpg',
  basketball: '2/26/USA_vs._China_Mens_Basketball_-_Beijing_2008_Olympic_Games_%282751923597%29.jpg',
  'football-soccer': '4/42/Football_in_Bloomington%2C_Indiana%2C_1995.jpg',
  futsal: 'c/ca/2018-10-18_Futsal_%28Boys_Bronze_medal_match%29_at_2018_Summer_Youth_Olympics_by_Sandro_Halank%E2%80%930035.jpg',
  volleyball: 'b/b0/Brasil_vence_a_Fran%C3%A7a_no_v%C3%B4lei_masculino_1037987-15.08.2016_ffz-6369.jpg',
  boxing: '8/8d/Hasanboy_Dusmatov_Rio2016.jpg',
  'muay-thai': '9/9a/Muay_Thai_Fight_Us_Vs_Burma_%2880668065%29.jpeg',
  kickboxing: '8/89/USMC-050716-M-1837P-001.jpg',
  'climbing-bouldering': '9/98/Bouldering.jpg',
  surfing: '4/4e/Mavericks_Surf_Contest_2010b.jpg',
  yoga: '6/65/Yoga4Love_Freedom_Gratitude.jpg',
  pilates: '9/91/Pilates_01.jpg',
  baseball: 'e/e7/Tommy_Milone_gives_up_a_home_run_to_Mike_Trout_on_May_21%2C_2017.jpg',
  softball: '0/06/Australia_v_Japan_Game_7_034.JPG',
  cricket: '7/7a/Pollock_to_Hussey.jpg',
  rugby: '5/5b/2014_Women%27s_Six_Nations_Championship_-_France_Italy_%2851%29.jpg',
  'field-hockey': '2/2d/Match_Hockey_Grande_Bretagne_x_Espagne_Jeux_Olympiques_2024_Terrain_1_Stade_Yves_Manoir_-_Colombes_%28FR92%29_-_2024-07-27_-_28.jpg',
  handball: 'f/fb/SAP_Arena_Handball_ausverkauft.jpg',
  'beach-volleyball': '5/52/Beach_volleyball_poland1.jpg',
  'sepak-takraw': '7/75/Incheon_AsianGames_Sepaktakraw_09_%2815291705581%29.jpg',
  'ultimate-frisbee': 'c/c8/James_White_Flick.jpg',
  'water-polo': 'e/e5/WaterPolo.JPG',
  'pencak-silat': 'e/e2/DSC_3099_wikimedia2020_deni_dahniel_atraksi_silek_minagkabau.jpg',
  karate: 'f/ff/WKF-Karate-World-Championships_2012_Paris_558.JPG',
  taekwondo: '5/5d/Milad_Kharchegani_at_the_2016_Summer_Olympics.jpg',
  judo: '5/52/White_Throws_Blue_for_Ippon.jpg',
  'brazilian-jiu-jitsu': '2/22/GABRIEL_VELLA_vs_ROMINHO_51.jpg',
  wrestling: 'e/e8/FreestyleWrestling4.jpg',
  mma: '4/49/UFC_131_Carwin_vs._JDS.jpg',
  fencing: '1/10/Final_Trophee_Monal_2012_n08.jpg',
  archery: 'b/ba/ArcheryGermanyEarly1980s-2.jpg',
  'horse-riding': 'f/fa/Horse_riding_in_coca_cola_arena_-_melbourne_show_2005.jpg',
  skiing: 'a/af/Ladies_Giant_Slalom_2.jpg',
  snowboarding: '1/16/Snowboarding.jpg',
  'ice-skating': '2/2a/Fumie_Suguri_at_the_2016_ISU_Adult_Figure_Skating_Competition.jpg',
  skateboarding: 'c/c0/BackSmithGrind.jpg',
  kitesurfing: 'b/b8/Kitesurfing_Sotavento.jpg',
  wakeboarding: '2/28/CH.ZG.Zug_Boardstock_2008-07-27_Wakeboarder_27_16x9-R_4K.jpg',
  'scuba-diving': '2/29/Underwater_photograph_of_a_recreational_scuba_diver_in_Playa_del_Carmen_2006.jpg',
  'rock-climbing': '1/19/Crack_climbing_in_Indian_Creek%2C_Utah.jpg',
  gymnastics: 'e/e7/Illia_Kovtun_performing_in_the_men%27s_parallel_bars_final_at_Paris_2024.png',
  trampoline: '5/5e/Rio_2016_Summer_Olympics_%2828558139233%29.jpg',
  calisthenics: 'b/ba/Planche.jpg',
  dance: '3/38/Two_dancers.jpg',
  bowling: 'f/fd/US_Navy_090819-N-2259V-119_A_Sailor_releases_the_ball_down_the_lane_at_a_bowling_competition_during_the_2009_San_Diego_Surface_Line_Week.jpg',
};

/** Thumbnail URL (330 px wide) for an exercise, or undefined when there is no photo. */
export function exercisePhoto(id: string): string | undefined {
  const p = P[id];
  if (!p) return undefined;
  if (p.startsWith('!')) return `https://upload.wikimedia.org/wikipedia/commons/${p.slice(1)}`;
  const file = p.split('/').pop()!;
  return `https://thumb.wikimedia.org/wikipedia/commons/thumb/${p}/330px-${file}${p.endsWith('.webm') ? '.jpg' : ''}`;
}

/** Commons page for the photo, used for the credit link. */
export function exercisePhotoCredit(id: string): string | undefined {
  const p = P[id];
  if (!p) return undefined;
  return `https://commons.wikimedia.org/wiki/File:${p.replace(/^!/, '').split('/').pop()}`;
}
