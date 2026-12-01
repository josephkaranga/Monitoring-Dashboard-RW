// ============================================================
// NBSAP Virtual Guide — tour content (English, Kinyarwanda, French).
//
// Each step points at a real element through its data-guide anchor
// (see guideDom.ts). Steps only describe what the screen really does;
// the guide never clicks, submits, approves or changes anything.
//
// French and Kinyarwanda texts were written for this release and should
// be reviewed by competent speakers before national roll-out.
// ============================================================

import type { RolePermissions, UserRole } from '../../types/index';
import type { Translated } from '../../i18n/lang';

/** What the guide knows about the signed-in user (from AuthContext and useMyScopes). */
export interface GuideContext {
  role: UserRole | null;
  permissions: RolePermissions | null;
  isValidator: boolean;
  isInstitutionAdmin: boolean;
}

export type StepText = Translated | ((ctx: GuideContext) => Translated);

export interface GuideStep {
  id: string;
  /** Page the step lives on; the guide opens it first. Omit to stay where you are. */
  route?: string;
  /** data-guide anchor to highlight. Omit for a centred explanation. */
  target?: string;
  /** On phones the anchor sits in the side menu, so the menu is opened for this step. */
  menu?: boolean;
  title: Translated;
  body: StepText;
  /** Shown instead of the generic notice when the anchor is not on screen. */
  missing?: Translated;
  /** Step shown only when this returns true. */
  when?: (ctx: GuideContext) => boolean;
}

export interface GuideTour {
  id: string;
  /** Raise when the content changes so finished users see "Updated". */
  version: number;
  icon: string;
  title: Translated;
  description: Translated;
  /** Completion message: what the user can now do. */
  done: Translated;
  available: (ctx: GuideContext) => boolean;
  steps: GuideStep[];
}

const T = (en: string, rw: string, fr: string): Translated => ({ en, rw, fr });

export const canSubmit = (c: GuideContext) => !!c.permissions?.canSubmitReports;
export const canReview = (c: GuideContext) => !!c.permissions?.canViewVerifQueue || c.isValidator;
export const isAdmin = (c: GuideContext) => c.role === 'dashboard_management';
const everyone = () => true;

// ── Interface texts ─────────────────────────────────────────

export const UI = {
  assistantName: T('NBSAP Assistant', 'Umufasha wa NBSAP', 'Assistant NBSAP'),
  guide: T('Guide', 'Ubufasha', 'Guide'),
  openGuide: T('Open the NBSAP guide', 'Fungura ubufasha bwa NBSAP', 'Ouvrir le guide NBSAP'),
  welcomeTitle: T(
    'Welcome to the NBSAP Monitoring System',
    'Murakaza neza muri sisitemu yo gukurikirana NBSAP',
    'Bienvenue dans le système de suivi du NBSAP'
  ),
  welcomeBody: T(
    'I am your guide. Short tours show you, one step at a time, how the system works for your role.',
    'Ndi umufasha wawe. Amasomo magufi akwereka, intambwe ku yindi, uko sisitemu ikora hakurikijwe inshingano zawe.',
    'Je suis votre guide. De courtes visites vous montrent, étape par étape, comment le système fonctionne pour votre rôle.'
  ),
  signedInAs: T('Signed in as {role}', 'Winjiye nka {role}', 'Connecté(e) en tant que {role}'),
  startTour: T('Start the tour', 'Tangira isomo', 'Commencer la visite'),
  seeAll: T('See all tours', 'Reba amasomo yose', 'Voir toutes les visites'),
  notNow: T('Not now', 'Ubu oya', 'Plus tard'),
  next: T('Next', 'Komeza', 'Suivant'),
  back: T('Back', 'Subira inyuma', 'Précédent'),
  finish: T('Finish', 'Soza', 'Terminer'),
  exit: T('Exit tour', 'Sohoka mu isomo', 'Quitter la visite'),
  exitHint: T(
    'Your place is saved. Resume it any time from the Guide button.',
    'Aho wari ugeze harabitswe. Ushobora gukomereza aho igihe cyose ukoresheje buto y’Ubufasha.',
    'Votre progression est enregistrée. Reprenez-la à tout moment avec le bouton Guide.'
  ),
  endTour: T('End tour', 'Hagarika isomo', 'Arrêter la visite'),
  stepOf: T('Step {n} of {total}', 'Intambwe ya {n} kuri {total}', 'Étape {n} sur {total}'),
  resume: T('Resume', 'Komeza', 'Reprendre'),
  restart: T('Restart', 'Ongera utangire', 'Recommencer'),
  start: T('Start', 'Tangira', 'Commencer'),
  statusNew: T('Not started', 'Ntiriratangira', 'Pas commencée'),
  statusInProgress: T(
    'In progress · step {n} of {total}',
    'Rirakomeje · intambwe ya {n} kuri {total}',
    'En cours · étape {n} sur {total}'
  ),
  statusDone: T('Completed', 'Ryarangiye', 'Terminée'),
  statusUpdated: T(
    'Updated since you finished it',
    'Ryavuguruwe nyuma yo kurirangiza',
    'Mise à jour depuis votre passage'
  ),
  stepsCount: T(
    '{n} steps · about {min} min',
    'Intambwe {n} · iminota {min}',
    '{n} étapes · environ {min} min'
  ),
  toursTitle: T('Guided tours', 'Amasomo agufasha', 'Visites guidées'),
  toursIntro: T(
    'Choose a tour. Each one shows the real screens and explains what to do and why.',
    'Hitamo isomo. Buri somo rikwereka amashusho nyayo kandi rigasobanura icyo ukora n’impamvu.',
    'Choisissez une visite. Chacune présente les écrans réels et explique quoi faire et pourquoi.'
  ),
  readOnlyNote: T(
    'The guide only shows and explains. It never submits, approves or changes records.',
    'Ubufasha bwerekana kandi busobanura gusa. Ntibwohereza, ntibwemeza kandi ntibuhindura amakuru.',
    'Le guide montre et explique uniquement. Il ne soumet, n’approuve ni ne modifie jamais de données.'
  ),
  resumeBanner: T(
    'You stopped “{tour}” at step {n} of {total}.',
    'Wahagaritse “{tour}” ku ntambwe ya {n} kuri {total}.',
    'Vous avez interrompu « {tour} » à l’étape {n} sur {total}.'
  ),
  close: T('Close', 'Funga', 'Fermer'),
  doneTitle: T('Tour complete', 'Isomo ryarangiye', 'Visite terminée'),
  doneReplay: T(
    'You can replay it any time from the Guide button.',
    'Ushobora kurisubiramo igihe cyose ukoresheje buto y’Ubufasha.',
    'Vous pouvez la revoir à tout moment depuis le bouton Guide.'
  ),
  suggested: T('Suggested next', 'Ibyo wakurikizaho', 'À suivre'),
  upNext: T('Up next: {tour}', 'Igikurikiraho: {tour}', 'Ensuite : {tour}'),
  nextTour: T('Next tour', 'Isomo rikurikira', 'Visite suivante'),
  startNext: T('Start the next tour', 'Tangira isomo rikurikiraho', 'Commencer la visite suivante'),
  allDone: T(
    'You have completed every tour available to your role.',
    'Warangije amasomo yose ajyanye n’inshingano zawe.',
    'Vous avez terminé toutes les visites disponibles pour votre rôle.'
  ),
  unavailableTitle: T('Not on screen right now', 'Ntibigaragara ubu', 'Non affiché pour le moment'),
  unavailableBody: T(
    'This part is not on your screen at the moment. It may appear only when there is data, or after an earlier action. Read the explanation below and continue.',
    'Iki gice ntikigaragara kuri ecran yawe ubu. Gishobora kugaragara gusa iyo hari amakuru, cyangwa nyuma y’igikorwa cyabanje. Soma ibisobanuro biri hasi ukomeze.',
    'Cet élément n’est pas affiché pour le moment. Il n’apparaît parfois que lorsqu’il y a des données, ou après une action préalable. Lisez l’explication ci-dessous et continuez.'
  ),
  loading: T('Opening the page…', 'Paji irafunguka…', 'Ouverture de la page…'),
  pausedTitle: T('Tour paused', 'Isomo ryahagaze', 'Visite en pause'),
  pausedBody: T(
    'You moved to another page. Continue the tour when you are ready.',
    'Wagiye ku yindi paji. Komeza isomo igihe witeguye.',
    'Vous êtes passé(e) à une autre page. Reprenez la visite quand vous êtes prêt(e).'
  ),
  continueTour: T('Continue tour', 'Komeza isomo', 'Continuer la visite'),
  progressLabel: T('Tour progress', 'Aho isomo rigeze', 'Progression de la visite'),
  keyboardHint: T(
    'Keyboard: ← → to move, Esc to exit.',
    'Mwandikisho: ← → kugenda, Esc gusohoka.',
    'Clavier : ← → pour naviguer, Échap pour quitter.'
  ),
};

export const ROLE_NAMES: Record<UserRole, Translated> = {
  policy_monitoring: T('Policy Monitor', 'Ukurikirana politiki', 'Suivi des politiques'),
  lead_government_ministry_reporting: T(
    'Lead Government Ministry Reporter',
    'Utanga raporo wa minisiteri iyoboye',
    'Rapporteur du ministère chef de file'
  ),
  local_reporting: T('Local Reporter', 'Utanga raporo w’ibanze', 'Rapporteur local'),
  dashboard_management: T(
    'REMA Administrator',
    'Umuyobozi wa sisitemu (REMA)',
    'Administrateur REMA'
  ),
  programme_alignment: T(
    'Development Partner',
    'Umufatanyabikorwa mu iterambere',
    'Partenaire de développement'
  ),
  public_viewer: T('Public Viewer', 'Ureba gusa', 'Lecteur public'),
};

const ROLE_INTRO: Record<UserRole, Translated> = {
  policy_monitoring: T(
    'As a Policy Monitor you follow national progress: the dashboard, targets, indicators, the map and reports. You can read everything you need; you do not submit or approve reports.',
    'Nk’ukurikirana politiki, ukurikirana aho igihugu kigeze: imbonerahamwe y’incamake, intego, ibipimo, ikarita na raporo. Ushobora gusoma ibyo ukeneye byose; ntiwohereza kandi ntiwemeza raporo.',
    'En tant que responsable du suivi des politiques, vous suivez les progrès nationaux : tableau de bord, cibles, indicateurs, carte et rapports. Vous consultez tout ce dont vous avez besoin, sans soumettre ni approuver de rapports.'
  ),
  lead_government_ministry_reporting: T(
    'As a Lead Government Ministry Reporter you submit reports for your institution. If you hold a validation role, you also review reports from collaborating organisations before they go to REMA.',
    'Nk’utanga raporo wa minisiteri iyoboye, wohereza raporo z’ikigo cyawe. Niba ufite inshingano yo kwemeza, unasuzuma raporo z’imiryango mufatanya mbere y’uko zigera kuri REMA.',
    'En tant que rapporteur du ministère chef de file, vous soumettez les rapports de votre institution. Si vous avez un rôle de validation, vous examinez aussi les rapports des organisations partenaires avant leur envoi à REMA.'
  ),
  local_reporting: T(
    'As a Local Reporter you submit reports for your district or institution, keep drafts, and correct reports that validators send back to you.',
    'Nk’utanga raporo w’ibanze, wohereza raporo z’akarere cyangwa ikigo cyawe, ukabika imishinga ya raporo, kandi ugakosora raporo abemeza bakugarurira.',
    'En tant que rapporteur local, vous soumettez les rapports de votre district ou institution, conservez vos brouillons et corrigez les rapports que les validateurs vous renvoient.'
  ),
  dashboard_management: T(
    'As a REMA Administrator you see the whole system: you manage users and their access, set the validation order, and give the final approval that publishes reports.',
    'Nk’umuyobozi wa sisitemu muri REMA, ubona sisitemu yose: ucunga abakoresha n’uburenganzira bwabo, ugena inzira yo kwemeza, kandi ni wowe utanga icyemezo cya nyuma gituma raporo itangazwa.',
    'En tant qu’administrateur REMA, vous voyez tout le système : vous gérez les utilisateurs et leurs accès, définissez l’ordre de validation et donnez l’approbation finale qui publie les rapports.'
  ),
  programme_alignment: T(
    'As a Development Partner you can view the dashboard, targets, indicators, budgets and reports to align your programmes with the NBSAP.',
    'Nk’umufatanyabikorwa mu iterambere, ushobora kureba imbonerahamwe y’incamake, intego, ibipimo, ingengo y’imari na raporo kugira ngo uhuze gahunda zawe na NBSAP.',
    'En tant que partenaire de développement, vous consultez le tableau de bord, les cibles, les indicateurs, les budgets et les rapports pour aligner vos programmes sur le NBSAP.'
  ),
  public_viewer: T(
    'As a Public Viewer you can see published information: the dashboard, targets, indicators, the map and reports.',
    'Nk’ureba gusa, ushobora kureba amakuru yatangajwe: imbonerahamwe y’incamake, intego, ibipimo, ikarita na raporo.',
    'En tant que lecteur public, vous consultez les informations publiées : tableau de bord, cibles, indicateurs, carte et rapports.'
  ),
};

const NOTIFICATIONS_STEP: Omit<GuideStep, 'id'> = {
  target: 'notifications',
  title: T('Notifications', 'Imenyesha', 'Notifications'),
  body: T(
    'The bell shows messages for you, such as a report returned for correction, a report published, or a decision on your request. A number means there are unread messages.',
    'Inzogera ikwereka ubutumwa bukugenewe, nk’iyo raporo igaruwe ngo ikosorwe, iyo raporo itangajwe, cyangwa icyemezo ku busabe bwawe. Umubare ugaragaza ubutumwa utarasoma.',
    'La cloche affiche les messages qui vous concernent : rapport renvoyé pour correction, rapport publié ou décision sur votre demande. Un chiffre indique des messages non lus.'
  ),
};

// ── Tours ───────────────────────────────────────────────────

export const TOURS: GuideTour[] = [
  {
    id: 'getting-started',
    version: 1,
    icon: 'fa-compass',
    title: T('Getting started', 'Gutangira', 'Premiers pas'),
    description: T(
      'Find your way around: the menu, notifications, settings and language, and this guide.',
      'Menya aho ibintu biri: menyu, imenyesha, igenamiterere n’ururimi, n’ubu bufasha.',
      'Repérez-vous : le menu, les notifications, les paramètres et la langue, et ce guide.'
    ),
    done: T(
      'You know your way around. Next, see how the dashboard reports national progress.',
      'Ubu uzi aho ibintu biri. Ubutaha, reba uko imbonerahamwe y’incamake yerekana aho igihugu kigeze.',
      'Vous savez vous repérer. Découvrez ensuite comment le tableau de bord présente les progrès nationaux.'
    ),
    available: everyone,
    steps: [
      {
        id: 'role',
        title: T(
          'What you can do here',
          'Ibyo ushobora gukora hano',
          'Ce que vous pouvez faire ici'
        ),
        body: ctx =>
          ctx.role
            ? ROLE_INTRO[ctx.role]
            : T(
                'This system follows Rwanda’s progress on the National Biodiversity Strategy and Action Plan.',
                'Iyi sisitemu ikurikirana aho u Rwanda rugeze mu gushyira mu bikorwa Ingamba n’Igenamigambi by’Igihugu ku Rusobe rw’Ibinyabuzima.',
                'Ce système suit les progrès du Rwanda dans la mise en œuvre de sa Stratégie et Plan d’action nationaux pour la biodiversité.'
              ),
      },
      {
        id: 'menu',
        target: 'sidebar',
        menu: true,
        title: T('Main menu', 'Menyu nkuru', 'Menu principal'),
        body: T(
          'The menu lists every page you can open, grouped into Analytics, Reporting, Governance and System. It only shows the pages your role can use. On a phone, open it with the ☰ button at the top left.',
          'Menyu igaragaza paji zose ushobora gufungura, zigabanyijemo Isesengura, Gutanga raporo, Imiyoborere na Sisitemu. Igaragaza gusa paji zijyanye n’inshingano zawe. Kuri telefoni, yifungure ukoresheje buto ☰ iri hejuru ibumoso.',
          'Le menu liste toutes les pages que vous pouvez ouvrir, regroupées en Analyse, Rapports, Gouvernance et Système. Il n’affiche que les pages autorisées pour votre rôle. Sur téléphone, ouvrez-le avec le bouton ☰ en haut à gauche.'
        ),
      },
      {
        id: 'title',
        target: 'page-title',
        title: T('Where you are', 'Aho uri', 'Où vous êtes'),
        body: T(
          'The title at the top always tells you which page you are on.',
          'Umutwe uri hejuru uhora ukwereka paji uriho.',
          'Le titre en haut de l’écran indique toujours la page affichée.'
        ),
      },
      { id: 'notifications', ...NOTIFICATIONS_STEP },
      {
        id: 'settings',
        target: 'settings-button',
        title: T('Settings and language', 'Igenamiterere n’ururimi', 'Paramètres et langue'),
        body: T(
          'Open Settings to update your profile, password and notifications, and to choose the interface language: English, Kinyarwanda or French. Press Save Settings to apply the language.',
          'Fungura Igenamiterere uhindure umwirondoro wawe, ijambo ry’ibanga n’imenyesha, kandi uhitemo ururimi: Icyongereza, Ikinyarwanda cyangwa Igifaransa. Kanda Save Settings kugira ngo ururimi rukurikizwe.',
          'Ouvrez les Paramètres pour mettre à jour votre profil, votre mot de passe et vos notifications, et choisir la langue de l’interface : anglais, kinyarwanda ou français. Cliquez sur Save Settings pour appliquer la langue.'
        ),
      },
      {
        id: 'guide',
        target: 'guide-button',
        title: T('Help is always here', 'Ubufasha buhora buhari', 'L’aide est toujours là'),
        body: T(
          'Open the Guide at any time to start a tour, resume one you left, or replay one you finished.',
          'Fungura Ubufasha igihe cyose ushaka gutangira isomo, gukomeza iryo wahagaritse, cyangwa gusubiramo iryo warangije.',
          'Ouvrez le Guide à tout moment pour lancer une visite, reprendre celle que vous avez quittée ou revoir une visite terminée.'
        ),
      },
    ],
  },

  {
    id: 'dashboard',
    version: 1,
    icon: 'fa-chart-line',
    title: T(
      'Understanding the dashboard',
      'Gusobanukirwa imbonerahamwe y’incamake',
      'Comprendre le tableau de bord'
    ),
    description: T(
      'Read national progress: the summary, key metrics, targets, milestones and reporting status.',
      'Soma aho igihugu kigeze: incamake, ibipimo by’ingenzi, intego, intambwe z’ingenzi n’aho raporo zigeze.',
      'Lire les progrès nationaux : synthèse, indicateurs clés, cibles, jalons et état des rapports.'
    ),
    done: T(
      'You can now read national progress and spot what needs attention.',
      'Ubu ushobora gusoma aho igihugu kigeze no kubona ibikeneye kwitabwaho.',
      'Vous savez maintenant lire les progrès nationaux et repérer ce qui demande attention.'
    ),
    available: everyone,
    steps: [
      {
        id: 'summary',
        route: '/dashboard',
        target: 'dash-summary',
        title: T('Executive summary', 'Incamake', 'Synthèse'),
        body: T(
          'A one-glance picture of national progress: how many goals, targets and indicators are on track, at risk or behind. Click a status to list the items behind it.',
          'Ishusho rusange y’aho igihugu kigeze: umubare w’intego nkuru, intego n’ibipimo biri ku murongo, biri mu kaga cyangwa bisigaye inyuma. Kanda ku rwego runaka urebe ibirugize.',
          'Une vue d’ensemble des progrès nationaux : combien d’objectifs, de cibles et d’indicateurs sont en bonne voie, à risque ou en retard. Cliquez sur un statut pour voir les éléments concernés.'
        ),
      },
      {
        id: 'metrics',
        route: '/dashboard',
        target: 'dash-metrics',
        title: T(
          'Key national metrics',
          'Ibipimo by’ingenzi by’igihugu',
          'Indicateurs nationaux clés'
        ),
        body: T(
          'Headline results reported by institutions, such as hectares restored, finance used and districts reporting. Only reports published after validation are counted. Click a metric to see it by district.',
          'Ibyagezweho by’ingenzi byatanzwe n’ibigo, nk’ubuso bwasubiranyijwe, amafaranga yakoreshejwe n’uturere twatanze raporo. Bibarwa gusa hakoreshejwe raporo zatangajwe nyuma yo kwemezwa. Kanda ku gipimo ukirebe ku rwego rw’akarere.',
          'Résultats phares déclarés par les institutions : hectares restaurés, financement utilisé, districts ayant rapporté… Seuls les rapports publiés après validation sont comptés. Cliquez sur un indicateur pour le détail par district.'
        ),
      },
      {
        id: 'hierarchy',
        route: '/dashboard',
        target: 'dash-hierarchy',
        title: T(
          'Goals, targets and indicators',
          'Intego nkuru, intego n’ibipimo',
          'Objectifs, cibles et indicateurs'
        ),
        body: T(
          'The NBSAP follows the Kunming-Montreal Global Biodiversity Framework: four goals (A–D), 22 national targets, and indicators that measure each target. Click a target to open its indicators and details.',
          'NBSAP ikurikiza Urwego Mpuzamahanga rwa Kunming-Montreal ku Rusobe rw’Ibinyabuzima: intego nkuru enye (A–D), intego 22 z’igihugu, n’ibipimo bipima buri ntego. Kanda ku ntego urebe ibipimo byayo n’ibisobanuro.',
          'Le NBSAP suit le Cadre mondial de la biodiversité de Kunming-Montréal : quatre objectifs (A–D), 22 cibles nationales et des indicateurs qui mesurent chaque cible. Cliquez sur une cible pour ouvrir ses indicateurs et détails.'
        ),
      },
      {
        id: 'milestones',
        route: '/dashboard',
        target: 'dash-milestones',
        title: T('Milestone tracker', 'Ikurikirana ry’intambwe z’ingenzi', 'Suivi des jalons'),
        body: T(
          'Key dates for the 22 targets, marked completed, in progress, upcoming or overdue. Use it to see what is due soon.',
          'Amatariki y’ingenzi y’intego 22, agaragaza ibyarangiye, ibirimo gukorwa, ibiri imbere n’ibyacyererewe. Bikwereka ibigomba gukorwa vuba.',
          'Les dates clés des 22 cibles : terminé, en cours, à venir ou en retard. Utilisez-le pour voir les échéances proches.'
        ),
      },
      {
        id: 'pipeline',
        route: '/dashboard',
        target: 'dash-pipeline',
        title: T('Reporting status', 'Aho raporo zigeze', 'État des rapports'),
        body: T(
          'How many reports are waiting at each validation stage, and how many were returned, published or rejected. Click a stage to filter the recent activity list below.',
          'Umubare wa raporo zitegereje kuri buri cyiciro cyo kwemezwa, n’izagaruwe, izatangajwe cyangwa izanzwe. Kanda ku cyiciro uyungurure urutonde rw’ibikorwa biheruka hasi.',
          'Le nombre de rapports en attente à chaque étape de validation, et ceux renvoyés, publiés ou rejetés. Cliquez sur une étape pour filtrer la liste d’activité ci-dessous.'
        ),
      },
      {
        id: 'attention',
        route: '/dashboard',
        target: 'dash-attention',
        title: T('Requires attention', 'Ibikeneye kwitabwaho', 'Points d’attention'),
        body: T(
          'Targets and indicators that are behind or at risk, so you can follow up with the responsible institutions. Click one for its details.',
          'Intego n’ibipimo bisigaye inyuma cyangwa biri mu kaga, kugira ngo ukurikirane n’ibigo bibishinzwe. Kanda kuri kimwe urebe ibisobanuro.',
          'Les cibles et indicateurs en retard ou à risque, pour assurer le suivi avec les institutions responsables. Cliquez sur un élément pour ses détails.'
        ),
      },
    ],
  },

  {
    id: 'targets-indicators',
    version: 1,
    icon: 'fa-bullseye',
    title: T('Targets and indicators', 'Intego n’ibipimo', 'Cibles et indicateurs'),
    description: T(
      'Find a national target, follow its progress, and read how each indicator is measured.',
      'Shaka intego y’igihugu, ukurikirane aho igeze, kandi usome uko buri gipimo gipimwa.',
      'Trouver une cible nationale, suivre ses progrès et comprendre comment chaque indicateur est mesuré.'
    ),
    done: T(
      'You can now find any target or indicator and read its details.',
      'Ubu ushobora gushaka intego cyangwa igipimo icyo ari cyo cyose no gusoma ibisobanuro byacyo.',
      'Vous savez maintenant trouver une cible ou un indicateur et lire ses détails.'
    ),
    available: everyone,
    steps: [
      {
        id: 'targets-search',
        route: '/targets',
        target: 'targets-search',
        title: T('Find a target', 'Shaka intego', 'Trouver une cible'),
        body: T(
          'Search the 22 national targets, or the indicators under them, by keyword.',
          'Shakisha mu ntego 22 z’igihugu, cyangwa mu bipimo byazo, ukoresheje ijambo.',
          'Recherchez parmi les 22 cibles nationales, ou leurs indicateurs, par mot-clé.'
        ),
      },
      {
        id: 'targets-list',
        route: '/targets',
        target: 'targets-list',
        title: T('Target progress', 'Aho intego igeze', 'Progrès des cibles'),
        body: T(
          'Each target shows its goal, progress and status. Progress is calculated from published reports only. Open a target to see its baseline, strategic actions and responsible institutions.',
          'Buri ntego igaragaza intego nkuru yayo, aho igeze n’uko ihagaze. Aho igeze bibarwa hakoreshejwe raporo zatangajwe gusa. Fungura intego urebe aho yahereye, ibikorwa by’ingenzi n’ibigo biyishinzwe.',
          'Chaque cible indique son objectif, sa progression et son statut. La progression est calculée uniquement à partir des rapports publiés. Ouvrez une cible pour voir sa référence, ses actions stratégiques et les institutions responsables.'
        ),
      },
      {
        id: 'tiers',
        route: '/indicators',
        target: 'indicators-tiers',
        title: T('Types of indicator', 'Ubwoko bw’ibipimo', 'Types d’indicateurs'),
        body: T(
          'Indicators follow the four KM-GBF types: headline, component, complementary and binary (yes/no). Click a type to show only those indicators.',
          'Ibipimo bikurikiza ubwoko bune bwa KM-GBF: iby’ingenzi, iby’ibice, iby’inyongera n’ibisubizwa yego/oya. Kanda ku bwoko urebe ibipimo byabwo gusa.',
          'Les indicateurs suivent les quatre types du KM-GBF : phares, composantes, complémentaires et binaires (oui/non). Cliquez sur un type pour n’afficher que ceux-là.'
        ),
      },
      {
        id: 'indicator-list',
        route: '/indicators',
        target: 'indicators-list',
        title: T('Indicator details', 'Ibisobanuro by’igipimo', 'Détails d’un indicateur'),
        body: T(
          'Each indicator shows its status, data source and reporting frequency. Filter by goal or search by name, then open one to read its definition, baseline, targets and who reports it.',
          'Buri gipimo kigaragaza uko gihagaze, aho amakuru aturuka n’inshuro gitangirwa raporo. Yungurura ukurikije intego nkuru cyangwa ushakishe izina, hanyuma ufungure kimwe usome ibisobanuro, aho cyahereye, intego zacyo n’ugitangira raporo.',
          'Chaque indicateur affiche son statut, sa source de données et sa fréquence. Filtrez par objectif ou cherchez par nom, puis ouvrez-en un pour lire sa définition, sa référence, ses cibles et qui le renseigne.'
        ),
      },
    ],
  },

  {
    id: 'map',
    version: 1,
    icon: 'fa-map-location-dot',
    title: T(
      'Using the district map',
      'Gukoresha ikarita y’uturere',
      'Utiliser la carte des districts'
    ),
    description: T(
      'Compare districts with map layers, overlays, the legend, dates and exports.',
      'Gereranya uturere ukoresheje ibyiciro by’ikarita, ibyongerwaho, ibisobanuro by’amabara, amatariki no kohereza hanze.',
      'Comparer les districts avec les couches, superpositions, légende, dates et exports.'
    ),
    done: T(
      'You can now compare districts on the map and export what you need.',
      'Ubu ushobora kugereranya uturere ku ikarita no gukura hanze ibyo ukeneye.',
      'Vous savez maintenant comparer les districts sur la carte et exporter ce qu’il vous faut.'
    ),
    available: everyone,
    steps: [
      {
        id: 'canvas',
        route: '/map',
        target: 'map-canvas',
        title: T('Rwanda’s districts', 'Uturere tw’u Rwanda', 'Les districts du Rwanda'),
        body: T(
          'The map shows Rwanda’s 30 districts, coloured by the layer you choose. Click a district to open its panel with its figures, protected areas and reports.',
          'Ikarita igaragaza uturere 30 tw’u Rwanda, dusizwe amabara bitewe n’icyiciro wahisemo. Kanda ku karere ufungure akanyabugingo kacyo karimo imibare, ahantu harinzwe na raporo.',
          'La carte montre les 30 districts du Rwanda, colorés selon la couche choisie. Cliquez sur un district pour ouvrir son panneau : chiffres, aires protégées et rapports.'
        ),
        missing: T(
          'The map is still loading. Wait a moment, then press Back and Next to show it.',
          'Ikarita iracyafunguka. Tegereza gato, hanyuma ukande Subira inyuma na Komeza kugira ngo igaragare.',
          'La carte est en cours de chargement. Patientez un instant, puis cliquez sur Précédent et Suivant pour l’afficher.'
        ),
      },
      {
        id: 'layers',
        route: '/map',
        target: 'map-layers',
        title: T('Map layers', 'Ibyiciro by’ikarita', 'Couches de la carte'),
        body: T(
          'Choose what the colours show: biodiversity index, forest cover, species richness, protected areas, wetlands, threat level or NBSAP progress.',
          'Hitamo icyo amabara agaragaza: igipimo cy’urusobe rw’ibinyabuzima, amashyamba, ubwinshi bw’amoko, ahantu harinzwe, ibishanga, urwego rw’ibyago cyangwa aho NBSAP igeze.',
          'Choisissez ce que montrent les couleurs : indice de biodiversité, couvert forestier, richesse en espèces, aires protégées, zones humides, niveau de menace ou progrès du NBSAP.'
        ),
        missing: T(
          'On a phone, tap Controls above the map to show the layers.',
          'Kuri telefoni, kanda Controls hejuru y’ikarita kugira ngo ibyiciro bigaragare.',
          'Sur téléphone, touchez Controls au-dessus de la carte pour afficher les couches.'
        ),
      },
      {
        id: 'overlays',
        route: '/map',
        target: 'map-overlays',
        title: T('Overlays', 'Ibyongerwaho', 'Superpositions'),
        body: T(
          'Add detail on top of the map: protected areas, rivers, lakes, GBIF species records and the locations of approved reports. Switch each one on or off.',
          'Ongeraho amakuru hejuru y’ikarita: ahantu harinzwe, inzuzi, ibiyaga, amakuru y’amoko ya GBIF n’aho raporo zemejwe ziherereye. Fungura cyangwa ufunge buri kimwe.',
          'Ajoutez des détails sur la carte : aires protégées, rivières, lacs, observations d’espèces GBIF et localisation des rapports approuvés. Activez ou désactivez chacun.'
        ),
        missing: T(
          'On a phone, tap Controls, then Overlays, to show them.',
          'Kuri telefoni, kanda Controls, hanyuma Overlays, kugira ngo bigaragare.',
          'Sur téléphone, touchez Controls, puis Overlays, pour les afficher.'
        ),
      },
      {
        id: 'legend',
        route: '/map',
        target: 'map-legend',
        title: T('Legend', 'Ibisobanuro by’amabara', 'Légende'),
        body: T(
          'Explains the colours and symbols of the current layer and overlays.',
          'Isobanura amabara n’ibimenyetso by’icyiciro n’ibyongerwaho biri ku ikarita.',
          'Explique les couleurs et symboles de la couche et des superpositions affichées.'
        ),
      },
      {
        id: 'time',
        route: '/map',
        target: 'map-time',
        title: T('Time period', 'Igihe', 'Période'),
        body: T(
          'Limit species records and reports to a date range.',
          'Garukira ku makuru y’amoko na raporo byo mu gihe runaka.',
          'Limitez les observations d’espèces et les rapports à une période.'
        ),
      },
      {
        id: 'export',
        route: '/map',
        target: 'map-export',
        title: T('Export', 'Gukura hanze', 'Export'),
        body: T(
          'Download the map as an image (PNG) or the district figures as a spreadsheet (CSV) for your own reports.',
          'Kuramo ikarita nk’ifoto (PNG) cyangwa imibare y’uturere nk’imbonerahamwe (CSV) uyikoreshe muri raporo zawe.',
          'Téléchargez la carte en image (PNG) ou les chiffres des districts en tableur (CSV) pour vos propres rapports.'
        ),
        missing: T(
          'On a phone, tap Controls above the map to show Export.',
          'Kuri telefoni, kanda Controls hejuru y’ikarita kugira ngo Export igaragare.',
          'Sur téléphone, touchez Controls au-dessus de la carte pour afficher Export.'
        ),
      },
    ],
  },

  {
    id: 'submit-report',
    version: 1,
    icon: 'fa-file-pen',
    title: T('Submitting a report', 'Kohereza raporo', 'Soumettre un rapport'),
    description: T(
      'Choose a module, fill in the form, attach evidence, complete the checklist and submit.',
      'Hitamo icyiciro cya raporo, wuzuze ifishi, ushyireho ibimenyetso, wuzuze urutonde rw’igenzura hanyuma wohereze.',
      'Choisir un module, remplir le formulaire, joindre les justificatifs, compléter la liste de contrôle et soumettre.'
    ),
    done: T(
      'You are ready to submit a report. Your work is saved as a draft while you type.',
      'Witeguye kohereza raporo. Ibyo wanditse bibikwa nk’umushinga wa raporo uko wandika.',
      'Vous êtes prêt(e) à soumettre un rapport. Votre travail est enregistré en brouillon au fil de la saisie.'
    ),
    available: canSubmit,
    steps: [
      {
        id: 'modules',
        route: '/reporting-toolkit',
        target: 'toolkit-modules',
        title: T(
          'Choose a reporting module',
          'Hitamo icyiciro cya raporo',
          'Choisir un module de rapport'
        ),
        body: T(
          'There are four modules: T01 National Institutional, T02 District Biodiversity, T03 Private Sector and T04 Research. Pick the one that matches what you report; each card shows how often it is due.',
          'Hari ibyiciro bine: T01 Raporo y’ibigo by’igihugu, T02 Urusobe rw’ibinyabuzima mu karere, T03 Abikorera na T04 Ubushakashatsi. Hitamo ikijyanye n’ibyo utangira raporo; buri karita igaragaza inshuro raporo itangwa.',
          'Il existe quatre modules : T01 Institutionnel national, T02 Biodiversité des districts, T03 Secteur privé et T04 Recherche. Choisissez celui qui correspond à votre rapport ; chaque carte indique sa fréquence.'
        ),
        missing: T(
          'A form is open. Use “← Back to Tools” to see the module cards.',
          'Hari ifishi ifunguye. Kanda “← Back to Tools” kugira ngo ubone amakarita y’ibyiciro.',
          'Un formulaire est ouvert. Utilisez « ← Back to Tools » pour voir les cartes des modules.'
        ),
      },
      {
        id: 'form',
        route: '/reporting-toolkit?tool=T01',
        target: 'report-header',
        title: T('The reporting form', 'Ifishi ya raporo', 'Le formulaire de rapport'),
        body: T(
          'This is the T01 form, opened as an example. It opens empty, and nothing is saved until you type.',
          'Iyi ni ifishi ya T01, yafunguwe nk’urugero. Ifunguka irimo ubusa, kandi nta kibikwa mbere y’uko wandika.',
          'Voici le formulaire T01, ouvert à titre d’exemple. Il s’ouvre vide et rien n’est enregistré tant que vous ne saisissez rien.'
        ),
      },
      {
        id: 'draft',
        route: '/reporting-toolkit?tool=T01',
        target: 'report-draft',
        title: T('Automatic drafts', 'Imishinga ibikwa yonyine', 'Brouillons automatiques'),
        body: T(
          'Once you start typing, the form is saved as a draft every few seconds. You can close the page and resume later, even on another device. This bar shows when it was last saved.',
          'Iyo utangiye kwandika, ifishi ibikwa nk’umushinga buri masegonda make. Ushobora gufunga paji ugakomeza nyuma, ndetse no ku kindi gikoresho. Uyu murongo ugaragaza igihe yabikiwe bwa nyuma.',
          'Dès que vous commencez à saisir, le formulaire est enregistré en brouillon toutes les quelques secondes. Vous pouvez fermer la page et reprendre plus tard, même sur un autre appareil. Cette barre indique le dernier enregistrement.'
        ),
      },
      {
        id: 'fields',
        route: '/reporting-toolkit?tool=T01',
        target: 'report-fields',
        title: T('Form fields', 'Ibice by’ifishi', 'Champs du formulaire'),
        body: T(
          'Fill in each field; fields marked * are required. Choose your organisation, the NBSAP target and the indicator: the form then shows the details linked to them so you report against the right target.',
          'Uzuza buri gice; ibifite * ni itegeko. Hitamo ikigo cyawe, intego ya NBSAP n’igipimo: ifishi ihita ikwereka ibisobanuro bibifitanye isano kugira ngo utange raporo ku ntego nyayo.',
          'Remplissez chaque champ ; ceux marqués * sont obligatoires. Choisissez votre organisation, la cible NBSAP et l’indicateur : le formulaire affiche alors les informations associées pour rapporter sur la bonne cible.'
        ),
      },
      {
        id: 'evidence',
        route: '/reporting-toolkit?tool=T01',
        target: 'report-evidence',
        title: T('Supporting evidence', 'Ibimenyetso', 'Justificatifs'),
        body: T(
          'Attach the documents, photos or data behind your figures (up to 10 MB each), and choose an evidence type for every file. Validators check this evidence before approving.',
          'Shyiraho inyandiko, amafoto cyangwa amakuru ashyigikira imibare yawe (kugeza kuri MB 10 kuri buri dosiye), kandi uhitemo ubwoko bwa buri kimenyetso. Abemeza basuzuma ibi bimenyetso mbere yo kwemeza.',
          'Joignez les documents, photos ou données qui étayent vos chiffres (10 Mo maximum chacun) et choisissez un type de justificatif pour chaque fichier. Les validateurs les vérifient avant d’approuver.'
        ),
      },
      {
        id: 'checklist',
        route: '/reporting-toolkit?tool=T01',
        target: 'report-checklist',
        title: T(
          'Data-quality checklist',
          'Urutonde rw’igenzura ry’ubuziranenge',
          'Liste de contrôle qualité'
        ),
        body: T(
          'Before submitting, confirm each data-quality item and accept the declaration. The Submit button stays disabled until the checklist is complete.',
          'Mbere yo kohereza, emeza buri ngingo y’ubuziranenge bw’amakuru kandi wemere itangazo. Buto yo kohereza ntikora kugeza urutonde rwuzuye.',
          'Avant de soumettre, confirmez chaque point de qualité des données et acceptez la déclaration. Le bouton de soumission reste désactivé tant que la liste n’est pas complète.'
        ),
        missing: T(
          'The checklist is still loading, or could not be loaded. It appears above the Submit button.',
          'Urutonde ruracyafunguka, cyangwa ntirwabashije gufunguka. Rugaragara hejuru ya buto yo kohereza.',
          'La liste est en cours de chargement ou n’a pas pu être chargée. Elle apparaît au-dessus du bouton de soumission.'
        ),
      },
      {
        id: 'submit',
        route: '/reporting-toolkit?tool=T01',
        target: 'report-submit',
        title: T('Submit', 'Kohereza', 'Soumettre'),
        body: T(
          'Submit Report first asks you to confirm. The report then goes to the first validation stage. It counts toward national progress only once it is published. The guide never presses this button for you.',
          'Submit Report ibanza kugusaba kwemeza. Raporo ihita ijya ku cyiciro cya mbere cyo kwemezwa. Ibarwa mu byagezweho by’igihugu ari uko imaze gutangazwa. Ubufasha ntibukanda iyi buto mu mwanya wawe.',
          'Submit Report demande d’abord une confirmation. Le rapport passe ensuite à la première étape de validation. Il ne compte dans les progrès nationaux qu’une fois publié. Le guide n’appuie jamais sur ce bouton à votre place.'
        ),
      },
    ],
  },

  {
    id: 'my-work',
    version: 1,
    icon: 'fa-list-check',
    title: T('Following up your reports', 'Gukurikirana raporo zawe', 'Suivre vos rapports'),
    description: T(
      'Resume drafts, follow each report through validation and correct returned reports.',
      'Komeza imishinga ya raporo, ukurikirane buri raporo mu kwemezwa kandi ukosore izagaruwe.',
      'Reprendre les brouillons, suivre chaque rapport en validation et corriger les rapports renvoyés.'
    ),
    done: T(
      'You know where to find your drafts and how to correct a returned report.',
      'Ubu uzi aho ubona imishinga ya raporo n’uko ukosora raporo yagaruwe.',
      'Vous savez où trouver vos brouillons et comment corriger un rapport renvoyé.'
    ),
    available: canSubmit,
    steps: [
      {
        id: 'drafts',
        route: '/reporting-toolkit',
        target: 'toolkit-drafts',
        title: T('Your drafts', 'Imishinga ya raporo yawe', 'Vos brouillons'),
        body: T(
          'Unfinished reports are listed here. Resume continues where you stopped; the bin deletes the draft and its files.',
          'Raporo zitarangiye zigaragara hano. Resume igukomereza aho wari ugeze; agakoni k’imyanda gasiba umushinga n’amadosiye yawo.',
          'Les rapports inachevés sont listés ici. Resume reprend là où vous vous êtes arrêté(e) ; la corbeille supprime le brouillon et ses fichiers.'
        ),
        missing: T(
          'You have no drafts right now. When you leave a form unfinished, it appears here as “Your drafts”.',
          'Nta mushinga wa raporo ufite ubu. Iyo usize ifishi itarangiye, igaragara hano munsi ya “Your drafts”.',
          'Vous n’avez aucun brouillon pour le moment. Un formulaire laissé inachevé apparaît ici sous « Your drafts ».'
        ),
      },
      {
        id: 'submissions',
        route: '/reporting-toolkit',
        target: 'toolkit-submissions',
        title: T('Your submissions', 'Raporo wohereje', 'Vos soumissions'),
        body: T(
          'Every report you submitted, with its status: In validation, Returned, Published or Rejected. Filter by module or export the list as CSV.',
          'Raporo zose wohereje, n’uko zihagaze: In validation (iri kwemezwa), Returned (yagaruwe), Published (yatangajwe) cyangwa Rejected (yanzwe). Yungurura ukurikije icyiciro cyangwa ukure urutonde hanze nka CSV.',
          'Tous les rapports soumis, avec leur statut : In validation, Returned, Published ou Rejected. Filtrez par module ou exportez la liste en CSV.'
        ),
        missing: T(
          'A form is open. Use “← Back to Tools” to see your submissions.',
          'Hari ifishi ifunguye. Kanda “← Back to Tools” kugira ngo ubone raporo wohereje.',
          'Un formulaire est ouvert. Utilisez « ← Back to Tools » pour voir vos soumissions.'
        ),
      },
      {
        id: 'returned',
        route: '/reporting-toolkit',
        target: 'toolkit-submissions',
        title: T('Returned reports', 'Raporo zagaruwe', 'Rapports renvoyés'),
        body: T(
          'When a validator returns a report, it shows “↩ Returned” with their note. Use “Correct & resubmit” to fix it and send it back; validation then starts again.',
          'Iyo uwemeza agaruye raporo, igaragaza “↩ Returned” hamwe n’ubutumwa bwe. Kanda “Correct & resubmit” uyikosore uyohereze; kwemeza byongera gutangira.',
          'Quand un validateur renvoie un rapport, il affiche « ↩ Returned » avec sa note. Utilisez « Correct & resubmit » pour le corriger et le renvoyer ; la validation recommence alors.'
        ),
      },
      { id: 'notified', ...NOTIFICATIONS_STEP },
    ],
  },

  {
    id: 'bulk-upload',
    version: 1,
    icon: 'fa-file-arrow-up',
    title: T(
      'Uploading many reports at once',
      'Kohereza raporo nyinshi icyarimwe',
      'Importer plusieurs rapports'
    ),
    description: T(
      'Use a template to submit many reports from one CSV or Excel file.',
      'Koresha icyitegererezo wohereze raporo nyinshi muri dosiye imwe ya CSV cyangwa Excel.',
      'Utiliser un modèle pour soumettre plusieurs rapports depuis un fichier CSV ou Excel.'
    ),
    done: T(
      'You can now prepare a file and import many reports in one go.',
      'Ubu ushobora gutegura dosiye no kohereza raporo nyinshi icyarimwe.',
      'Vous savez maintenant préparer un fichier et importer plusieurs rapports en une fois.'
    ),
    available: canSubmit,
    steps: [
      {
        id: 'template',
        route: '/bulk-upload',
        target: 'bulk-template',
        title: T('1. Module and template', '1. Icyiciro n’icyitegererezo', '1. Module et modèle'),
        body: T(
          'Choose the module and download its template. It has one column per form field, with the required ones marked.',
          'Hitamo icyiciro maze ukuremo icyitegererezo cyacyo. Gifite inkingi imwe kuri buri gice cy’ifishi, ibisabwa byanze bikunze byerekanywe.',
          'Choisissez le module et téléchargez son modèle. Il comporte une colonne par champ du formulaire, les champs obligatoires étant signalés.'
        ),
      },
      {
        id: 'file',
        route: '/bulk-upload',
        target: 'bulk-file',
        title: T('2. Your file', '2. Dosiye yawe', '2. Votre fichier'),
        body: T(
          'Fill in one row per report and choose your CSV or Excel file.',
          'Uzuza umurongo umwe kuri buri raporo hanyuma uhitemo dosiye yawe ya CSV cyangwa Excel.',
          'Remplissez une ligne par rapport, puis choisissez votre fichier CSV ou Excel.'
        ),
      },
      {
        id: 'declaration',
        route: '/bulk-upload',
        target: 'bulk-declaration',
        title: T('3. Declaration', '3. Itangazo', '3. Déclaration'),
        body: T(
          'Accept the data-quality declaration. It covers every row of the file.',
          'Emera itangazo ry’ubuziranenge bw’amakuru. Rireba imirongo yose iri muri dosiye.',
          'Acceptez la déclaration de qualité des données. Elle couvre toutes les lignes du fichier.'
        ),
      },
      {
        id: 'import',
        route: '/bulk-upload',
        target: 'bulk-import',
        title: T(
          '4. Check, then import',
          '4. Genzura, hanyuma wohereze',
          '4. Vérifier, puis importer'
        ),
        body: T(
          'The system checks every row first and lists any errors by row number. Nothing is saved unless the whole file is valid, so you can fix the file and try again.',
          'Sisitemu ibanza kugenzura buri murongo ikagaragaza amakosa ukurikije nimero y’umurongo. Nta kibikwa keretse dosiye yose ari nzima, bityo ushobora gukosora dosiye ukongera ukagerageza.',
          'Le système vérifie d’abord chaque ligne et liste les erreurs par numéro de ligne. Rien n’est enregistré si tout le fichier n’est pas valide : vous pouvez corriger et réessayer.'
        ),
      },
    ],
  },

  {
    id: 'review-reports',
    version: 1,
    icon: 'fa-file-circle-check',
    title: T('Reviewing reports', 'Gusuzuma raporo', 'Examiner les rapports'),
    description: T(
      'Work through your validation queue: open a report, check its evidence and decide.',
      'Kora ku rutonde rwawe rwo kwemeza: fungura raporo, usuzume ibimenyetso, hanyuma ufate icyemezo.',
      'Traiter votre file de validation : ouvrir un rapport, vérifier ses justificatifs et décider.'
    ),
    done: T(
      'You can now review reports at your validation stage.',
      'Ubu ushobora gusuzuma raporo ziri ku cyiciro cyawe cyo kwemeza.',
      'Vous savez maintenant examiner les rapports à votre étape de validation.'
    ),
    available: canReview,
    steps: [
      {
        id: 'queue',
        route: '/verification-queue',
        target: 'queue-header',
        title: T('Verification queue', 'Urutonde rwo kwemeza', 'File de vérification'),
        body: T(
          'Reports wait here for validation. Each report passes through the validation stages in order, and only the reviewer for the current stage can act on it.',
          'Raporo zitegerereza hano kwemezwa. Buri raporo inyura mu byiciro byo kwemeza ku murongo, kandi usuzuma ufite icyiciro iriho ni we wenyine ushobora kuyifataho icyemezo.',
          'Les rapports attendent ici leur validation. Chaque rapport passe les étapes de validation dans l’ordre, et seul le validateur de l’étape en cours peut agir.'
        ),
      },
      {
        id: 'view',
        route: '/verification-queue',
        target: 'queue-view',
        title: T('Choose what to show', 'Hitamo ibyo kwerekana', 'Choisir l’affichage'),
        body: T(
          '“My queue” shows the reports waiting for you. You can also list all reports in validation, or those returned, published or rejected.',
          '“My queue” igaragaza raporo zigutegereje. Ushobora no kureba raporo zose ziri kwemezwa, cyangwa izagaruwe, izatangajwe n’izanzwe.',
          '« My queue » affiche les rapports qui vous attendent. Vous pouvez aussi lister tous les rapports en validation, ou ceux renvoyés, publiés ou rejetés.'
        ),
      },
      {
        id: 'open',
        route: '/verification-queue',
        target: 'queue-list',
        title: T('Open a report', 'Fungura raporo', 'Ouvrir un rapport'),
        body: T(
          'Click a report to open it. You see every field, the attached evidence with its type, and the history of earlier decisions.',
          'Kanda kuri raporo uyifungure. Ubona ibice byayo byose, ibimenyetso byometseho n’ubwoko bwabyo, n’amateka y’ibyemezo byabanje.',
          'Cliquez sur un rapport pour l’ouvrir : tous les champs, les justificatifs joints avec leur type et l’historique des décisions précédentes.'
        ),
        missing: T(
          'There is nothing in this list right now. Reports appear here when they reach your stage.',
          'Nta kintu kiri kuri uru rutonde ubu. Raporo zigaragara hano iyo zigeze ku cyiciro cyawe.',
          'Cette liste est vide pour le moment. Les rapports apparaissent ici lorsqu’ils atteignent votre étape.'
        ),
      },
      {
        id: 'decide',
        route: '/verification-queue',
        target: 'queue-list',
        title: T('Your decision', 'Icyemezo cyawe', 'Votre décision'),
        body: T(
          'In the report, write a note and choose: Approve (sends it to the next stage, or publishes it at the last stage), Return for Correction (sends it back to the submitter) or Reject. A note is required to return or reject. Each decision asks you to confirm and is recorded.',
          'Muri raporo, andika ubutumwa hanyuma uhitemo: Approve (iyohereza ku cyiciro gikurikira, cyangwa iyitangaza ku cyiciro cya nyuma), Return for Correction (iyisubiza uwayohereje) cyangwa Reject (kuyanga). Ubutumwa ni ngombwa kugira ngo uyigarure cyangwa uyange. Buri cyemezo gisaba kwemeza kandi kirabikwa.',
          'Dans le rapport, rédigez une note et choisissez : Approve (envoie à l’étape suivante, ou publie à la dernière étape), Return for Correction (renvoie au soumissionnaire) ou Reject. Une note est obligatoire pour renvoyer ou rejeter. Chaque décision demande confirmation et est enregistrée.'
        ),
      },
      {
        id: 'own',
        title: T('Your own reports', 'Raporo zawe bwite', 'Vos propres rapports'),
        body: T(
          'You cannot approve a report you submitted yourself; another reviewer must decide on it. This keeps every published figure independently checked.',
          'Ntushobora kwemeza raporo wohereje ubwawe; undi usuzuma ni we ugomba kuyifataho icyemezo. Ibi bituma buri mubare utangazwa ugenzurwa n’undi muntu.',
          'Vous ne pouvez pas approuver un rapport que vous avez soumis vous-même ; un autre validateur doit en décider. Chaque chiffre publié est ainsi vérifié de façon indépendante.'
        ),
      },
    ],
  },

  {
    id: 'reports',
    version: 1,
    icon: 'fa-file-contract',
    title: T('Reports and exports', 'Raporo no kuzikura hanze', 'Rapports et exports'),
    description: T(
      'Analyse published data by theme, filter it and download it for your own use.',
      'Sesengura amakuru yatangajwe ukurikije ingingo, uyayungurure kandi uyakuremo uyakoreshe.',
      'Analyser les données publiées par thème, les filtrer et les télécharger.'
    ),
    done: T(
      'You can now find and download the reports you need.',
      'Ubu ushobora kubona no gukuramo raporo ukeneye.',
      'Vous savez maintenant trouver et télécharger les rapports dont vous avez besoin.'
    ),
    available: everyone,
    steps: [
      {
        id: 'tabs',
        route: '/reports',
        target: 'reports-tabs',
        title: T('Report views', 'Uburyo bwo kureba raporo', 'Vues des rapports'),
        body: T(
          'Switch between Overview, Targets & Indicators, Financial, Reporting Status, Evidence & Activities, Trends and Submissions.',
          'Hinduranya hagati ya Overview (incamake), Targets & Indicators (intego n’ibipimo), Financial (imari), Reporting Status (aho raporo zigeze), Evidence & Activities (ibimenyetso n’ibikorwa), Trends (uko bigenda bihinduka) na Submissions (raporo zoherejwe).',
          'Passez de Overview à Targets & Indicators, Financial, Reporting Status, Evidence & Activities, Trends et Submissions.'
        ),
      },
      {
        id: 'filters',
        route: '/reports',
        target: 'reports-actions',
        title: T('Filter and export', 'Kuyungurura no gukura hanze', 'Filtrer et exporter'),
        body: T(
          'Filters narrow the data by status, module, district and year. CSV and PDF download the data; Narrative Doc and Narrative PDF produce a full written report for Word or as a PDF.',
          'Filters ziyungurura amakuru ukurikije uko ahagaze, icyiciro, akarere n’umwaka. CSV na PDF bikuramo amakuru; Narrative Doc na Narrative PDF bitanga raporo yanditse yuzuye ya Word cyangwa PDF.',
          'Filters restreint les données par statut, module, district et année. CSV et PDF téléchargent les données ; Narrative Doc et Narrative PDF produisent un rapport rédigé complet pour Word ou en PDF.'
        ),
      },
    ],
  },

  {
    id: 'administration',
    version: 1,
    icon: 'fa-users-gear',
    title: T('Administration', 'Ubuyobozi bwa sisitemu', 'Administration'),
    description: T(
      'Manage people and access, role requests and the validation order.',
      'Gucunga abantu n’uburenganzira bwabo, ubusabe bwo guhindura inshingano n’inzira yo kwemeza.',
      'Gérer les personnes et leurs accès, les demandes de rôle et l’ordre de validation.'
    ),
    done: T(
      'You know where each administrative task is done.',
      'Ubu uzi aho buri gikorwa cy’ubuyobozi gikorerwa.',
      'Vous savez où se fait chaque tâche d’administration.'
    ),
    available: c => isAdmin(c) || c.isInstitutionAdmin,
    steps: [
      {
        id: 'users',
        route: '/users',
        target: 'page-content',
        when: isAdmin,
        title: T('User management', 'Gucunga abakoresha', 'Gestion des utilisateurs'),
        body: T(
          'Create users, search and filter them by role, change a role, and set each person’s access scope (institution and district). New sign-ups wait here, inactive, until you activate them. You can also suspend, deactivate or reactivate accounts.',
          'Hanga abakoresha, ubashakishe kandi ubayungurure ukurikije inshingano, uhindure inshingano, kandi ugene aho buri muntu agarukira (ikigo n’akarere). Abiyandikishije bashya bategerereza hano badakora kugeza ubakoresheje. Ushobora no guhagarika by’agateganyo, gufunga cyangwa gusubizaho konti.',
          'Créez des utilisateurs, recherchez-les et filtrez-les par rôle, modifiez un rôle et définissez le périmètre d’accès de chacun (institution et district). Les nouvelles inscriptions attendent ici, inactives, jusqu’à leur activation. Vous pouvez aussi suspendre, désactiver ou réactiver des comptes.'
        ),
      },
      {
        id: 'role-requests',
        route: '/role-requests/admin',
        target: 'page-content',
        when: isAdmin,
        title: T('Role requests', 'Ubusabe bwo guhindura inshingano', 'Demandes de rôle'),
        body: T(
          'Approve or reject requests from users who need a different role. You cannot approve a request about your own account.',
          'Emeza cyangwa wange ubusabe bw’abakoresha bakeneye inshingano zindi. Ntushobora kwemeza ubusabe bureba konti yawe.',
          'Approuvez ou rejetez les demandes des utilisateurs qui ont besoin d’un autre rôle. Vous ne pouvez pas approuver une demande concernant votre propre compte.'
        ),
      },
      {
        id: 'workflow',
        route: '/validation-workflow',
        target: 'page-content',
        when: isAdmin,
        title: T('Validation workflow', 'Inzira yo kwemeza', 'Circuit de validation'),
        body: T(
          'Set the stages a report passes through before it is published, their order, and who acts at each one.',
          'Gena ibyiciro raporo inyuramo mbere yo gutangazwa, uko bikurikirana, n’ushinzwe buri cyiciro.',
          'Définissez les étapes qu’un rapport traverse avant publication, leur ordre et qui intervient à chacune.'
        ),
      },
      {
        id: 'institution',
        route: '/my-institution',
        target: 'page-content',
        when: c => c.isInstitutionAdmin,
        title: T('My institution', 'Ikigo cyanjye', 'Mon institution'),
        body: T(
          'Approve people who asked to join your institution, as data entry or viewer, and remove members who leave. Validators and administrators are managed by REMA.',
          'Emeza abantu basabye kwinjira mu kigo cyawe, nk’abinjiza amakuru cyangwa abareba gusa, kandi ukure abavuyemo. Abemeza n’abayobozi ba sisitemu bacungwa na REMA.',
          'Approuvez les personnes qui demandent à rejoindre votre institution, en saisie ou en consultation, et retirez les membres qui partent. Les validateurs et administrateurs sont gérés par REMA.'
        ),
      },
    ],
  },
];

// ── Helpers ─────────────────────────────────────────────────

export function stepsFor(tour: GuideTour, ctx: GuideContext): GuideStep[] {
  return tour.steps.filter(s => !s.when || s.when(ctx));
}

export function toursFor(ctx: GuideContext): GuideTour[] {
  return TOURS.filter(t => t.available(ctx) && stepsFor(t, ctx).length > 0);
}

/**
 * The tours to go on to after `afterId`: those the user has not finished,
 * in menu order, starting with the one after it and wrapping round.
 */
export function upcomingTours(
  tours: GuideTour[],
  afterId: string,
  isDone: (tour: GuideTour) => boolean
): GuideTour[] {
  const i = tours.findIndex(t => t.id === afterId);
  const ordered = i < 0 ? tours : [...tours.slice(i + 1), ...tours.slice(0, i)];
  return ordered.filter(t => t.id !== afterId && !isDone(t));
}

export function stepBody(step: GuideStep, ctx: GuideContext): Translated {
  return typeof step.body === 'function' ? step.body(ctx) : step.body;
}

export function estimatedMinutes(stepCount: number): number {
  return Math.max(1, Math.round(stepCount * 0.4));
}

/** The pathname and, if any, the search of a step route. */
export function splitRoute(route: string): { pathname: string; search: string } {
  const i = route.indexOf('?');
  return i < 0
    ? { pathname: route, search: '' }
    : { pathname: route.slice(0, i), search: route.slice(i) };
}

/** True when the browser is on the step's page (same path and, if given, same query). */
export function onRoute(route: string, pathname: string, search: string): boolean {
  const r = splitRoute(route);
  if (r.pathname !== pathname) return false;
  if (!r.search) return true;
  const want = new URLSearchParams(r.search);
  const have = new URLSearchParams(search);
  for (const [k, v] of want) if (have.get(k) !== v) return false;
  return true;
}
