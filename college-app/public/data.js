/* College knowledge base.
 * Figures are approximate (recent Common Data Set / admissions-office numbers) and
 * deadlines are the *typical* pattern: always confirm on the college's own site.
 * dl = [plan, "MM-DD"]. Aug–Dec dates fall in the cycle year, Jan–Mar in the next year.
 */
(function () {
  // id, name, city, state, overall acceptance %, SAT mid-50 [lo,hi], test policy, application platform,
  // type, # typical supplemental essays, deadlines, Wikipedia title (for the photo), admissions url, program multipliers
  const c = (id, name, city, state, ar, sat, tp, app, type, supp, dl, wiki, url, p) =>
    ({ id, name, city, state, ar, sat, tp, app, type, supp, dl, wiki, url, p: p || {} });
  const CA = 'Common App', UC = 'UC Application';
  const COLLEGES = [
    c('stanford','Stanford University','Stanford','CA',3.6,[1500,1570],'required',CA,'Private',8,[['REA','11-01'],['RD','01-05']],'Stanford_University','https://admission.stanford.edu',{cs:.6}),
    c('caltech','California Institute of Technology','Pasadena','CA',2.7,[1530,1580],'required',CA,'Private',6,[['REA','11-01'],['RD','01-05']],'California_Institute_of_Technology','https://admissions.caltech.edu',{cs:.85,eng:.9}),
    c('harvard','Harvard University','Cambridge','MA',3.6,[1500,1580],'required',CA,'Private',5,[['REA','11-01'],['RD','01-01']],'Harvard_University','https://college.harvard.edu/admissions'),
    c('columbia','Columbia University','New York','NY',3.9,[1510,1560],'optional',CA,'Private',7,[['ED','11-01'],['RD','01-01']],'Columbia_University','https://undergrad.admissions.columbia.edu'),
    c('princeton','Princeton University','Princeton','NJ',4.6,[1510,1570],'required',CA,'Private',5,[['REA','11-01'],['RD','01-01']],'Princeton_University','https://admission.princeton.edu'),
    c('mit','Massachusetts Institute of Technology','Cambridge','MA',4.5,[1520,1580],'required','MIT Application','Private',5,[['EA','11-01'],['RD','01-05']],'Massachusetts_Institute_of_Technology','https://mitadmissions.org',{cs:.8,eng:.9}),
    c('yale','Yale University','New Haven','CT',4.6,[1500,1570],'required',CA,'Private',5,[['REA','11-01'],['RD','01-02']],'Yale_University','https://admissions.yale.edu'),
    c('duke','Duke University','Durham','NC',5.1,[1520,1570],'optional',CA,'Private',4,[['ED','11-01'],['RD','01-02']],'Duke_University','https://admissions.duke.edu'),
    c('upenn','University of Pennsylvania','Philadelphia','PA',5.4,[1500,1560],'required',CA,'Private',4,[['ED','11-01'],['RD','01-05']],'University_of_Pennsylvania','https://admissions.upenn.edu',{biz:.75,cs:.7}),
    c('brown','Brown University','Providence','RI',5.2,[1510,1570],'required',CA,'Private',6,[['ED','11-01'],['RD','01-05']],'Brown_University','https://admission.brown.edu'),
    c('northeastern','Northeastern University','Boston','MA',5.6,[1480,1550],'optional',CA,'Private',2,[['ED','11-01'],['EA','11-01'],['RD','01-05']],'Northeastern_University','https://admissions.northeastern.edu',{cs:.8}),
    c('dartmouth','Dartmouth College','Hanover','NH',6.0,[1500,1560],'required',CA,'Private',4,[['ED','11-01'],['RD','01-02']],'Dartmouth_College','https://admissions.dartmouth.edu'),
    c('nyu','New York University','New York','NY',8.0,[1470,1550],'optional',CA,'Private',2,[['ED','11-01'],['ED2','01-01'],['RD','01-05']],'New_York_University','https://www.nyu.edu/admissions',{arts:.5,biz:.7}),
    c('cornell','Cornell University','Ithaca','NY',8.4,[1500,1560],'required',CA,'Private',3,[['ED','11-01'],['RD','01-02']],'Cornell_University','https://admissions.cornell.edu',{cs:.55,eng:.75}),
    c('ucla','University of California, Los Angeles','Los Angeles','CA',9.0,null,'blind',UC,'Public',0,[['RD','11-30']],'University_of_California,_Los_Angeles','https://admission.ucla.edu',{cs:.55,eng:.75}),
    c('cmc','Claremont McKenna College','Claremont','CA',9.6,[1500,1560],'optional',CA,'Private',3,[['ED','11-01'],['ED2','01-05'],['RD','01-05']],'Claremont_McKenna_College','https://www.cmc.edu/admission'),
    c('usc','University of Southern California','Los Angeles','CA',10.4,[1480,1560],'optional',CA,'Private',4,[['RD','01-15']],'University_of_Southern_California','https://admission.usc.edu',{cs:.7,arts:.55}),
    c('bu','Boston University','Boston','MA',10.8,[1440,1540],'optional',CA,'Private',2,[['ED','11-01'],['ED2','01-04'],['RD','01-04']],'Boston_University','https://www.bu.edu/admissions'),
    c('georgetown','Georgetown University','Washington','DC',12,[1450,1550],'required','Common App or Georgetown App','Private',4,[['REA','11-01'],['RD','01-10']],'Georgetown_University','https://uadmissions.georgetown.edu'),
    c('bc','Boston College','Chestnut Hill','MA',12.6,[1450,1540],'optional',CA,'Private',2,[['ED','11-01'],['ED2','01-02'],['RD','01-02']],'Boston_College','https://www.bc.edu/admission'),
    c('miami','University of Miami','Coral Gables','FL',19,[1370,1500],'optional',CA,'Private',2,[['ED','11-01'],['ED2','01-15'],['RD','01-05']],'University_of_Miami','https://admissions.miami.edu'),
    c('ucsb','University of California, Santa Barbara','Santa Barbara','CA',27.8,null,'blind',UC,'Public',0,[['RD','11-30']],'University_of_California,_Santa_Barbara','https://admissions.sa.ucsb.edu',{cs:.5,eng:.7}),
    c('ucsd','University of California, San Diego','La Jolla','CA',28.4,null,'blind',UC,'Public',0,[['RD','11-30']],'University_of_California,_San_Diego','https://admissions.ucsd.edu',{cs:.5,eng:.7}),
    c('syracuse','Syracuse University','Syracuse','NY',42,[1270,1430],'optional',CA,'Private',1,[['ED','11-15'],['EA','11-15'],['RD','01-01']],'Syracuse_University','https://admissions.syr.edu'),
    c('fordham','Fordham University','New York','NY',56.3,[1330,1490],'optional',CA,'Private',1,[['EA','11-01'],['RD','01-15']],'Fordham_University','https://www.fordham.edu/admission'),
    c('bridgewater','Bridgewater State University','Bridgewater','MA',88,[1000,1180],'optional','Own application','Public',0,[['EA','11-15'],['RD','03-01']],'Bridgewater_State_University','https://www.bridgew.edu/admissions'),
    // more popular schools
    c('uchicago','University of Chicago','Chicago','IL',4.5,[1510,1570],'optional',CA,'Private',4,[['ED','11-01'],['EA','11-01'],['ED2','01-04'],['RD','01-04']],'University_of_Chicago','https://collegeadmissions.uchicago.edu'),
    c('jhu','Johns Hopkins University','Baltimore','MD',6.5,[1530,1560],'required',CA,'Private',4,[['ED','11-01'],['ED2','01-04'],['RD','01-05']],'Johns_Hopkins_University','https://apply.jhu.edu',{eng:.75}),
    c('northwestern','Northwestern University','Evanston','IL',7.0,[1500,1560],'optional',CA,'Private',3,[['ED','11-01'],['RD','01-03']],'Northwestern_University','https://admissions.northwestern.edu'),
    c('rice','Rice University','Houston','TX',7.7,[1520,1570],'optional',CA,'Private',3,[['ED','11-01'],['RD','01-04']],'Rice_University','https://admission.rice.edu'),
    c('vanderbilt','Vanderbilt University','Nashville','TN',5.6,[1500,1570],'optional',CA,'Private',3,[['ED','11-01'],['ED2','01-03'],['RD','01-05']],'Vanderbilt_University','https://admissions.vanderbilt.edu'),
    c('wustl','Washington University in St. Louis','St. Louis','MO',12,[1500,1570],'optional',CA,'Private',4,[['ED','11-01'],['ED2','01-03'],['RD','01-03']],'Washington_University_in_St._Louis','https://admissions.wustl.edu'),
    c('notredame','University of Notre Dame','Notre Dame','IN',12,[1470,1550],'optional',CA,'Private',3,[['REA','11-01'],['RD','01-05']],'University_of_Notre_Dame','https://admissions.nd.edu'),
    c('cmu','Carnegie Mellon University','Pittsburgh','PA',11,[1510,1560],'optional',CA,'Private',3,[['RD','01-05']],'Carnegie_Mellon_University','https://admission.enrollment.cmu.edu',{cs:.4,eng:.7,arts:.6}),
    c('emory','Emory University','Atlanta','GA',11,[1480,1550],'optional',CA,'Private',3,[['ED','11-01'],['ED2','01-01'],['RD','01-01']],'Emory_University','https://apply.emory.edu'),
    c('uva','University of Virginia','Charlottesville','VA',16,[1410,1540],'optional',CA,'Public',3,[['ED','11-01'],['EA','11-01'],['RD','01-05']],'University_of_Virginia','https://admission.virginia.edu',{cs:.7}),
    c('umich','University of Michigan','Ann Arbor','MI',17.8,[1430,1530],'optional',CA,'Public',2,[['EA','11-01'],['RD','02-01']],'University_of_Michigan','https://admissions.umich.edu',{cs:.6,eng:.8}),
    c('unc','University of North Carolina at Chapel Hill','Chapel Hill','NC',17,[1330,1500],'optional',CA,'Public',3,[['EA','10-15'],['RD','01-15']],'University_of_North_Carolina_at_Chapel_Hill','https://admissions.unc.edu'),
    c('berkeley','University of California, Berkeley','Berkeley','CA',11.6,null,'blind',UC,'Public',0,[['RD','11-30']],'University_of_California,_Berkeley','https://admissions.berkeley.edu',{cs:.35,eng:.6}),
    c('gatech','Georgia Institute of Technology','Atlanta','GA',16,[1370,1530],'required',CA,'Public',1,[['EA','10-15'],['RD','01-05']],'Georgia_Tech','https://admission.gatech.edu',{cs:.7,eng:.85}),
    c('utaustin','University of Texas at Austin','Austin','TX',31,[1230,1500],'required','ApplyTexas','Public',2,[['RD','12-01']],'University_of_Texas_at_Austin','https://admissions.utexas.edu',{cs:.2,eng:.6,biz:.5}),
    c('tufts','Tufts University','Medford','MA',10,[1500,1550],'optional',CA,'Private',3,[['ED','11-01'],['ED2','01-04'],['RD','01-04']],'Tufts_University','https://admissions.tufts.edu'),
    c('williams','Williams College','Williamstown','MA',8.5,[1490,1560],'optional',CA,'Private',2,[['ED','11-10'],['RD','01-07']],'Williams_College','https://admission.williams.edu'),
    c('amherst','Amherst College','Amherst','MA',8.7,[1490,1560],'optional',CA,'Private',3,[['ED','11-01'],['RD','01-02']],'Amherst_College','https://www.amherst.edu/admission'),
    c('swarthmore','Swarthmore College','Swarthmore','PA',7.5,[1500,1560],'optional',CA,'Private',3,[['ED','11-15'],['RD','01-05']],'Swarthmore_College','https://www.swarthmore.edu/admissions-aid'),
    c('pomona','Pomona College','Claremont','CA',6.9,[1500,1560],'optional',CA,'Private',3,[['ED','11-15'],['RD','01-05']],'Pomona_College','https://www.pomona.edu/admission'),
    c('wellesley','Wellesley College','Wellesley','MA',13.5,[1470,1550],'optional',CA,'Private',2,[['ED','11-01'],['RD','01-08']],'Wellesley_College','https://www.wellesley.edu/admission'),
    c('wakeforest','Wake Forest University','Winston-Salem','NC',21,[1390,1500],'optional',CA,'Private',3,[['ED','11-15'],['RD','01-01']],'Wake_Forest_University','https://admissions.wfu.edu'),
    c('tulane','Tulane University','New Orleans','LA',11,[1440,1530],'optional',CA,'Private',2,[['ED','11-01'],['EA','11-15'],['RD','01-15']],'Tulane_University','https://admission.tulane.edu'),
    c('uf','University of Florida','Gainesville','FL',24,[1340,1500],'required',CA,'Public',2,[['EA','11-01'],['RD','11-01']],'University_of_Florida','https://admissions.ufl.edu',{cs:.7}),
    c('purdue','Purdue University','West Lafayette','IN',50,[1190,1450],'optional',CA,'Public',1,[['EA','11-01'],['RD','01-15']],'Purdue_University','https://admissions.purdue.edu',{cs:.4,eng:.6}),
    c('uiuc','University of Illinois Urbana-Champaign','Champaign','IL',43,[1290,1500],'optional',CA,'Public',2,[['EA','11-01'],['RD','01-05']],'University_of_Illinois_Urbana-Champaign','https://admissions.illinois.edu',{cs:.3,eng:.55}),
    c('calpoly','California Polytechnic State University, San Luis Obispo','San Luis Obispo','CA',30,null,'blind','Cal State Apply','Public',0,[['RD','11-30']],'California_Polytechnic_State_University,_San_Luis_Obispo','https://admissions.calpoly.edu',{cs:.5,eng:.7}),
    c('osu','The Ohio State University','Columbus','OH',49,[1280,1450],'optional',CA,'Public',0,[['EA','11-01'],['RD','02-01']],'Ohio_State_University','https://admissions.osu.edu'),
    c('pennstate','Penn State University','University Park','PA',54,[1230,1420],'optional',CA,'Public',0,[['EA','11-01'],['RD','01-15']],'Pennsylvania_State_University','https://admissions.psu.edu'),
    c('wisconsin','University of Wisconsin–Madison','Madison','WI',43,[1370,1510],'optional',CA,'Public',2,[['EA','11-01'],['RD','02-01']],'University_of_Wisconsin–Madison','https://admissions.wisc.edu'),
    c('uw','University of Washington','Seattle','WA',43,null,'optional','UW Application','Public',2,[['RD','11-15']],'University_of_Washington','https://admit.washington.edu',{cs:.25,eng:.6}),
    c('umass','UMass Amherst','Amherst','MA',58,[1250,1440],'optional',CA,'Public',0,[['EA','11-01'],['RD','02-01']],'University_of_Massachusetts_Amherst','https://www.umass.edu/admissions',{cs:.7}),
    c('vt','Virginia Tech','Blacksburg','VA',57,[1200,1390],'optional',CA,'Public',1,[['EA','11-15'],['RD','01-15']],'Virginia_Tech','https://vt.edu/admissions',{eng:.75}),
    c('lehigh','Lehigh University','Bethlehem','PA',31,[1400,1500],'optional',CA,'Private',2,[['ED','11-15'],['ED2','01-01'],['RD','01-01']],'Lehigh_University','https://admissions.lehigh.edu'),
    c('case','Case Western Reserve University','Cleveland','OH',27,[1430,1530],'optional',CA,'Private',1,[['ED','11-01'],['RD','01-15']],'Case_Western_Reserve_University','https://case.edu/admission'),
    c('brandeis','Brandeis University','Waltham','MA',39,[1400,1520],'optional',CA,'Private',2,[['ED','11-15'],['RD','01-15']],'Brandeis_University','https://www.brandeis.edu/admissions'),
    c('rutgers','Rutgers University–New Brunswick','New Brunswick','NJ',66,[1260,1470],'optional','Rutgers Application','Public',0,[['RD','12-01']],'Rutgers_University','https://admissions.rutgers.edu'),
  ];

  // How much harder (<1) or easier (>1) a program tends to be than the school average. A rough estimate only.
  const DEFAULT_MULT = { cs: .7, eng: .85, biz: .9, nursing: .7, arts: .6, hum: 1.05, stem: 1, other: 1 };
  const MAJOR_RULES = [
    ['cs', /comput|software|data sci|informatics|\bcs\b|machine learning|\bai\b|cyber/i],
    ['eng', /engineer|mechanical|electrical|aerospace|civil|robotic/i],
    ['nursing', /nurs/i],
    ['biz', /business|financ|econom|account|marketing|management|entrepreneur/i],
    ['arts', /\bart|music|theat|drama|film|design|architect|dance/i],
    ['hum', /english|histor|philos|politic|psych|sociol|human|language|journal|communic|international|relations|law|classics/i],
    ['stem', /bio|chem|physic|neuro|math|stat|science|environment|pre-?med/i],
  ];
  function majorCategory(major) {
    if (!major) return 'other';
    for (const [k, re] of MAJOR_RULES) if (re.test(major)) return k;
    return 'other';
  }
  function programRate(college, major) {
    if (!college) return null;
    const cat = majorCategory(major);
    const mult = college.p[cat] != null ? college.p[cat] : DEFAULT_MULT[cat];
    const v = Math.max(0.5, Math.min(95, college.ar * mult));
    return { value: v, cat, mult, estimated: mult !== 1 };
  }

  const COMMON_APP_PROMPTS = [
    'Some students have a background, identity, interest, or talent that is so meaningful they believe their application would be incomplete without it. If this sounds like you, then please share your story.',
    'The lessons we take from obstacles we encounter can be fundamental to later success. Recount a time when you faced a challenge, setback, or failure. How did it affect you, and what did you learn from the experience?',
    'Reflect on a time when you questioned or challenged a belief or idea. What prompted your thinking? What was the outcome?',
    'Reflect on something that someone has done for you that has made you happy or thankful in a surprising way. How has this gratitude affected or motivated you?',
    'Discuss an accomplishment, event, or realization that sparked a period of personal growth and a new understanding of yourself or others.',
    'Describe a topic, idea, or concept you find so engaging that it makes you lose all track of time. Why does it captivate you? What or who do you turn to when you want to learn more?',
    'Share an essay on any topic of your choice. It can be one you\'ve already written, one that responds to a different prompt, or one of your own design.',
  ];

  // Schools that typically require the CSS Profile in addition to the FAFSA (confirm on each school's aid page).
  const CSS_IDS = new Set(['stanford','caltech','harvard','columbia','princeton','mit','yale','duke','upenn','brown','northeastern','dartmouth','nyu','cornell','cmc','usc','bu','georgetown','bc','miami','uchicago','jhu','northwestern','rice','vanderbilt','wustl','notredame','cmu','emory','tufts','williams','amherst','swarthmore','pomona','wellesley','wakeforest','tulane','lehigh','case','brandeis','syracuse','fordham']);

  window.CA_DATA = { COLLEGES, majorCategory, programRate, COMMON_APP_PROMPTS, CSS_IDS };
})();
