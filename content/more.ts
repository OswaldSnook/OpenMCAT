// Original OpenMCAT material, second set. Data in science passages is invented for practice.
type Q = [stem: string, choices: string[], answer: number, explanation: string, skill?: number];
const INV = "Invented for practice";

// CARS skills: 1 comprehension, 2 within the text, 3 beyond the text
export const CARS_MORE: Record<string, Q[]> = {
  veblen: [
    ["The central claim of the passage is that:", ["productive labor is shunned mainly because it is unpleasant.", "leisure is honored largely because it displays wealth and power.", "the wealthy work harder than others suppose.", "ancient philosophers were wrong to value contemplation."], 1, "The author says esteem needs evidence, and visible freedom from labor is the readiest evidence of wealth. Unpleasantness is never offered as the main reason.", 1],
    ["By “a mental short-cut,” the author means that people:", ["save effort by avoiding hard thinking whenever someone else can do it.", "come to treat a sign of low standing as if it were bad in itself.", "judge others only after careful evidence.", "forget that wealth can be lost."], 1, "Labor began as evidence of inferior force and then came to be regarded as intrinsically base. The sign is mistaken for the thing.", 1],
    ["The author puts “high thinking” in quotation marks most likely to:", ["credit a specific philosopher.", "suggest some distance from the refined view being described.", "define a technical term.", "stress that leisure improves thought."], 1, "The tone toward “persons of refined taste” is detached and ironic. No philosopher is credited, and the author does not endorse the view.", 2],
    ["Which finding would most weaken the author's argument?", ["Wealthy people hide their free time and gain esteem anyway.", "Wealthy people buy costly homes.", "Servants dislike menial tasks.", "Societies differ in how much leisure they allow each class."], 0, "The argument depends on leisure earning esteem as visible evidence. Esteem without display would cut that link.", 3],
    ["A modern professional who often mentions how busy they are would, for this author, pose a puzzle because:", ["busyness is a form of menial work that servants are expected to do.", "the display of labor, not leisure, is being used to claim status.", "professionals lack wealth.", "esteem no longer depends on evidence."], 1, "The passage expects abstention from labor to be the mark of standing. Status claimed through visible work reverses that sign, though it still relies on evidence.", 3],
  ],
  dewey: [
    ["The author's main point is that schools should:", ["teach skills first, information second and thinking last.", "center on conditions that call for and test thinking.", "replace information with practical skill.", "drop mathematics that has no practical use."], 1, "Thinking is called “the method of intelligent learning,” and splitting it from skill and information is why all three are done poorly.", 1],
    ["The author describes information cut off from thoughtful action as harmful chiefly because it:", ["takes too long to memorize.", "looks like knowledge and breeds conceit.", "is usually false.", "distracts from skill."], 1, "It “simulates knowledge and thereby develops the poison of conceit,” which blocks further growth.", 1],
    ["The remark that the first point “may sound like a silly truism” serves to:", ["admit that the point is trivial and not worth further discussion.", "prepare the claim that an obvious point is widely ignored.", "mock the reader.", "introduce a counterexample."], 1, "The author adds “It ought to be one; but unfortunately it is not,” then shows how theory and practice neglect it.", 2],
    ["Which lesson best fits the author's view?", ["Students memorize the steps of long division, then practice them on many similar problems each day.", "Students try to share supplies fairly among tables, then work out a method for dividing.", "Students hear a lecture on the history of arithmetic.", "Students copy the teacher's solved examples."], 1, "It begins with doing something and meeting the result, which the author calls the starting phase of thought. The others begin with ready-made subject matter.", 3],
    ["The passage implies that a worker with skill but no understanding of purpose is:", ["more efficient than others because no time is lost in reflection.", "easily controlled by people whose aims may be unscrupulous.", "unable to form habits.", "likely to become conceited."], 1, "Such skill leaves a person at the mercy of routine and of others “not especially scrupulous.” Conceit is tied to information, not skill.", 2],
  ],
  woolf: [
    ["The author's central claim about fiction is that it should:", ["follow plots that readers already know.", "try to render the mind's shifting impressions rather than meet convention.", "avoid ordinary subjects.", "describe the material world more exactly, down to the smallest detail of dress."], 1, "The novelist's task is said to be conveying the “varying, this unknown and uncircumscribed spirit.”", 1],
    ["The contrast between “gig lamps symmetrically arranged” and “a luminous halo” suggests that life is:", ["brighter in cities than in the country.", "not an orderly series of separate events.", "too dim to be described.", "best seen from a distance."], 1, "Lamps in neat order stand for conventional plotted events. The halo is diffuse and continuous.", 2],
    ["The author's attitude toward Joyce's work is best described as:", ["unreserved admiration.", "respect for its aim and importance, mixed with some reservation.", "dismissal because it is difficult.", "indifference."], 1, "She calls it sincere and “undeniably important,” but also “difficult or unpleasant as we may judge it,” and says her view is hazarded rather than affirmed.", 2],
    ["In the passage, “materialists” most likely refers to novelists who:", ["write mainly for money and not for love of the craft.", "concentrate on external detail at the cost of inner life.", "deny religion.", "set their stories in shops and factories rather than in homes."], 1, "They are contrasted with Joyce, who is “spiritual” in revealing the flickerings of the innermost flame.", 1],
    ["With which statement would the author be most likely to agree?", ["A novel about an uneventful afternoon can be as full of life as one about a war.", "Readers should not be asked to do without the familiar signposts of plot, comedy and tragedy.", "Tragedy is the highest form of fiction.", "A writer should decide on a plot before recording impressions."], 0, "She warns against assuming that life exists more fully in what is commonly thought big than in what is commonly thought small.", 3],
  ],
  kandinsky: [
    ["The passage is mainly concerned with distinguishing:", ["the lasting achievements of ancient art from the passing fashions of modern art.", "outward imitation of past art from likeness that grows out of shared inner feeling.", "sculpture from painting.", "artists from their audiences."], 1, "The two resemblances are called “diametrically opposed”: one external and without a future, one internal and carrying its seed.", 1],
    ["The image of the monkey holding a book illustrates:", ["the playfulness of art.", "a form copied without the meaning that gave rise to it.", "the ignorance of the public.", "the slow progress of culture from imitation toward real skill."], 1, "The animal has the outward look of reading, but its actions have no real meaning for it.", 1],
    ["Why does the author expect the present sympathy with the Primitives to be brief?", ["Their techniques have been lost.", "The modern soul is flawed by doubt left over from materialism.", "Audiences prefer realism.", "Greek art is a stronger model."], 1, "Doubt and materialist philosophy “divide our soul sharply” from theirs. The cracked vase makes the same point.", 2],
    ["A composer today writes in a medieval style because the calm devotion of that music matches their own deepest concerns. The author would most likely call this:", ["mere aping, since the outward form is borrowed.", "the second, internal kind of resemblance.", "a product of materialism.", "impossible."], 1, "The outward form returns because the inner feeling is alike, which is the kind that has a future.", 3],
    ["Which assumption underlies the opening claim that efforts to revive past principles produce art that is “still-born”?", ["Art draws its life from the spirit of its own time.", "Older artists were less skilled.", "Audiences reject old styles.", "Principles of art never change from one age to the next."], 0, "If each period's art comes from its own inner life, borrowed principles lack what made them live.", 2],
  ],
  addams: [
    ["The passage mainly aims to:", ["argue that charity should be ended because poor neighbors already help one another enough.", "show how charity methods clash with the moral standards of the people being helped.", "prove that poor people are kinder than rich people by nature.", "describe housing in a poor district."], 1, "The stories of neighborly help set up the claim that cautious relief offends the recipients' own sense of right and wrong.", 1],
    ["The account of the husband who slept on a park bench mainly serves to:", ["show how badly the city housed its workers.", "illustrate generosity given at real cost and without a special claim.", "criticize the friend for hiding her situation.", "suggest that summer hides poverty."], 1, "The writer stresses that the two women had only worked in the same factory, and that he accepted the hardship uncomplainingly.", 2],
    ["According to the passage, why is ready help “the most natural thing in the world” among these neighbors?", ["They are watched by charity agencies and want to appear deserving of help.", "All of them live close to the edge and know one another's affairs.", "They expect to be repaid.", "They are related."], 1, "The shared precarious level and intimate knowledge produce the outflow of sympathy. Repayment and kinship are not claimed.", 1],
    ["How would a recipient described here most likely interpret a two-week investigation before aid is granted?", ["As proof that aid is handed out fairly", "As selfishness dressed as caution", "As a sign of friendship", "As a legal requirement"], 1, "Delay and caution appear to them as “the cold and calculating action of a selfish man.”", 3],
    ["Which fact, if true, would most challenge the author's explanation of neighborly generosity?", ["Neighbors in secure, wealthy districts who barely know each other help just as readily.", "Some landladies refuse to share coal with tenants who have fallen behind on several weeks of rent.", "Charity visitors are often young.", "Relief agencies have limited funds."], 0, "The explanation rests on shared precariousness and intimate knowledge. Equal help without either would undercut it.", 3],
  ],
  tocq: [
    ["The main idea of the passage is that Americans are:", ["unhappy because they are poor.", "restless because they pursue physical well-being in a limited life.", "content with their fortunes but far too busy to notice or enjoy them.", "sad because their politics are unstable."], 1, "The taste for physical gratifications is named the “original source” of their inquietude, sharpened by the shortness of life.", 1],
    ["The examples of the unfinished house and the garden let before it bears are used to show:", ["poor planning by builders.", "how readily gains are given up for new pursuits.", "the low value of land.", "generosity toward strangers."], 1, "They support the line that the American “clutches everything, he holds nothing fast.”", 2],
    ["What does the author present as new about the American case?", ["That happy people can be restless", "That a whole people shows this restlessness", "That wealth brings anxiety", "That death interrupts ambition before its aims are met"], 1, "The spectacle is “as old as the world; the novelty is to see a whole people furnish an exemplification of it.”", 1],
    ["The author suggests that a society with permanent ranks and fixed customs would, compared with America, show:", ["more restlessness, because people feel trapped in their places.", "less restlessness, because one stimulant to it is missing.", "the same restlessness.", "no desire for comfort, because none is on display."], 1, "Laws and customs that make no condition permanent are “a great additional stimulant.” Remove them and that stimulus goes, though the desire itself may remain.", 3],
    ["Which present-day pattern best matches the behavior described?", ["A person who keeps switching to newer phones and jobs while worrying about better options missed", "A person who saves patiently for decades to buy one house and then stays in it for the rest of their life", "A person who gives away possessions", "A person who avoids all travel"], 0, "It combines constant exchange of one gratification for another with dread of missing the shortest path.", 3],
  ],
};

type Fig = { kind: "bar" | "line" | "scatter"; x_label: string; y_label: string; series: { label: string; points: { x: string; y: number; error?: number; mark?: string }[] }[]; caption: string; source: string };
const pts = (xs: (string | number)[], ys: number[], e?: number | number[], marks: string[] = []) => ys.map((y, i) => ({ x: String(xs[i]), y, ...(e != null ? { error: Array.isArray(e) ? e[i] : e } : {}), ...(marks[i] ? { mark: marks[i] } : {}) }));

// Science skills: 1 concepts, 2 problem solving, 3 research design, 4 data and statistics
export const SCIENCE_PASSAGES: { id: string; title: string; body: string; figure: Fig; questions: [string, ...Q][] }[] = [
  { id: "sci-lactamase", title: "Two inhibitors of a β-lactamase", body: "β-Lactamases let bacteria survive penicillins by hydrolyzing the four-membered lactam ring. In one class of these enzymes, an active-site serine attacks the lactam carbonyl to form an acyl-enzyme, which water then cleaves.\n\nResearchers purified a β-lactamase and measured initial rates at 25 °C and pH 7.0 with a substrate that changes color when its ring opens. They repeated the assay with 5 µM of Compound A or 5 µM of Compound B. All tubes held the same amount of enzyme. Without an inhibitor, the fitted $K_m$ was 20 µM and $V_{max}$ was 100 µM/min.\n\nWith Compound A, the fitted $K_m$ rose to 60 µM and $V_{max}$ did not change. With Compound B, $V_{max}$ fell to 50 µM/min and $K_m$ did not change.",
    figure: { kind: "line", x_label: "Substrate (µM)", y_label: "Initial rate (µM/min)", series: [{ label: "No inhibitor", points: pts([5, 10, 20, 40, 80, 160], [20, 33.3, 50, 66.7, 80, 88.9]) }, { label: "Compound A", points: pts([5, 10, 20, 40, 80, 160], [7.7, 14.3, 25, 40, 57.1, 72.7]) }, { label: "Compound B", points: pts([5, 10, 20, 40, 80, 160], [10, 16.7, 25, 33.3, 40, 44.4]) }], caption: "Figure 1. Initial rate against substrate concentration with and without 5 µM inhibitor.", source: INV },
    questions: [
      ["1A", "At 20 µM substrate, Compounds A and B lower the rate equally. What happens as substrate rises far above 160 µM?", ["Both curves approach 100 µM/min.", "A approaches 100 µM/min and B approaches 50 µM/min.", "A approaches 50 µM/min and B approaches 100 µM/min.", "Both curves approach 50 µM/min."], 1, "A is competitive, so excess substrate restores $V_{max}$. B is noncompetitive: it lowers $V_{max}$ to 50 at any substrate level.", 4],
      ["1A", "What is $K_i$ for Compound A?", ["1.7 µM", "2.5 µM", "5 µM", "15 µM"], 1, "Apparent $K_m = K_m(1 + [I]/K_i)$, so $60 = 20(1 + 5/K_i)$ and $K_i = 2.5$ µM.", 2],
      ["5D", "The lactam carbonyl is far more reactive toward nucleophiles than an ordinary amide. Which reason is best?", ["The ring nitrogen carries a full negative charge.", "Ring strain and weaker resonance make the carbonyl more electrophilic.", "The ring is aromatic.", "The carbonyl oxygen is a better leaving group than the ring nitrogen."], 1, "Amides are normally stabilized by nitrogen donating into the carbonyl. The strained four-membered ring limits that overlap and is relieved by opening.", 1],
      ["1A", "Which experiment best tests whether Compound B binds reversibly?", ["Repeat the assay at pH 8.0 and compare the new rate with the one measured before.", "Mix enzyme with B, dilute the mixture 100-fold, and see whether activity returns.", "Double the substrate concentration.", "Measure the mass of Compound B."], 1, "Dilution drops free inhibitor. Activity returns if B can dissociate and stays low if B is bound permanently.", 3],
    ] },
  { id: "sci-respiration", title: "Finding a block in respiration", body: "Researchers measured oxygen use by cultured muscle cells while adding drugs in order. **Oligomycin** blocks ATP synthase. **FCCP** carries protons across the inner mitochondrial membrane. **Rotenone plus antimycin** blocks complexes I and III.\n\nThey compared untreated cells with cells given Compound X for one hour. Cell number and glucose supply were matched. Oxygen use that remains after rotenone and antimycin comes from outside the respiratory chain.",
    figure: { kind: "bar", x_label: "Condition, added in order", y_label: "Oxygen use (pmol/min)", series: [{ label: "Untreated", points: pts(["Basal", "Oligomycin", "FCCP", "Rotenone + antimycin"], [100, 35, 180, 15], [6, 4, 10, 2]) }, { label: "Compound X", points: pts(["Basal", "Oligomycin", "FCCP", "Rotenone + antimycin"], [60, 30, 70, 15], [5, 4, 6, 2]) }], caption: "Figure 1. Oxygen use after each addition. Error bars show one standard deviation, n = 6.", source: INV },
    questions: [
      ["1D", "How much of the untreated cells' basal oxygen use was linked to making ATP?", ["35 pmol/min", "65 pmol/min", "85 pmol/min", "100 pmol/min"], 1, "Oligomycin stops ATP synthase, so the drop it causes is the ATP-linked part: 100 − 35 = 65.", 4],
      ["1D", "Why does FCCP raise oxygen use in untreated cells?", ["It activates ATP synthase, so protons return faster and more ATP is made per O₂ used.", "It collapses the proton gradient, so electron transport runs without back-pressure.", "It donates electrons to complex IV.", "It blocks the citric acid cycle."], 1, "The gradient normally resists further proton pumping. With protons leaking back, the chain runs at its maximum rate.", 1],
      ["1D", "Which explanation best fits the Compound X data?", ["X uncouples the membrane.", "X limits the maximum rate of electron transport.", "X blocks only ATP synthase.", "X increases proton leak."], 1, "FCCP removes the brake but barely raises oxygen use, so the chain itself, or its electron supply, is limiting. An uncoupler would raise basal use.", 2],
      ["1D", "Which result would best show that X acts at complex I?", ["Adding succinate restores oxygen use in X-treated cells.", "Adding more glucose changes nothing.", "Adding oligomycin lowers oxygen use further in X-treated cells.", "X also slows cell division."], 0, "Succinate feeds electrons through complex II, bypassing complex I. Recovery points to a block at complex I.", 3],
    ] },
  { id: "sci-reporter", title: "A hormone-responsive promoter", body: "Dexamethasone is a synthetic glucocorticoid. To find how it raises transcription of a liver gene, researchers joined the gene's promoter to a luciferase reporter and transfected the construct into liver cells. A second plasmid with a constantly active promoter driving a different luciferase was added to every dish.\n\nThey also made a version lacking a 15-base-pair sequence called the glucocorticoid response element (ΔGRE). Some dishes received an antagonist that occupies the glucocorticoid receptor's hormone-binding site.",
    figure: { kind: "bar", x_label: "Promoter and treatment", y_label: "Relative luciferase activity", series: [{ label: "Activity", points: pts(["Normal, vehicle", "Normal, dex", "Normal, dex + antagonist", "ΔGRE, vehicle", "ΔGRE, dex"], [1, 8.2, 1.4, 0.9, 1.1], [0.1, 0.9, 0.2, 0.1, 0.2], ["", "*"]) }], caption: "Figure 1. Reporter activity relative to the normal promoter with vehicle. Error bars show standard error, n = 5. * p < 0.01 against vehicle.", source: INV },
    questions: [
      ["1B", "What do the data support?", ["Dexamethasone raises transcription only when the GRE is present.", "The GRE is needed for basal transcription.", "The antagonist destroys the GRE, so the hormone has nothing to act on.", "Dexamethasone slows breakdown of luciferase protein."], 0, "Dex raises activity about eightfold with the GRE and hardly at all without it. Basal activity is similar with or without the GRE.", 4],
      ["1B", "Why was the second luciferase plasmid included?", ["To raise transcription in all dishes", "To correct for differences in transfection and cell number", "To compete for the glucocorticoid receptor and limit its effect", "To show the GRE sequence is correct"], 1, "Its promoter does not respond to treatment, so its signal tracks how much DNA got in and how many cells survived.", 3],
      ["3A", "Before hormone binds, where is most glucocorticoid receptor found, and what follows binding?", ["In the plasma membrane; it opens an ion channel and lets Ca²⁺ in", "In the cytoplasm; it moves to the nucleus and binds DNA", "In the nucleolus; it makes rRNA", "In the ER; it is secreted"], 1, "Steroids cross the membrane and bind intracellular receptors, which act as transcription factors.", 1],
      ["2A", "A cell line lacks G proteins of every type. Compared with normal cells, its response to dexamethasone in this assay would most likely be:", ["absent.", "about the same.", "reversed.", "delayed by days."], 1, "This pathway runs through an intracellular receptor and does not need a G protein.", 2],
    ] },
  { id: "sci-kidney", title: "Two patients who cannot concentrate urine", body: "Two patients pass large volumes of dilute urine. A clinic measured urine osmolality after eight hours without water, then again one hour after an injection of desmopressin, a drug that acts at the kidney's vasopressin (ADH) receptor. A healthy volunteer was tested for comparison.\n\nThe ADH receptor in the collecting duct is coupled to a stimulatory G protein. Its signal causes vesicles holding aquaporin-2 to fuse with the apical membrane.",
    figure: { kind: "bar", x_label: "Person", y_label: "Urine osmolality (mOsm/kg)", series: [{ label: "After water deprivation", points: pts(["Healthy", "Patient 1", "Patient 2"], [800, 150, 160]) }, { label: "After desmopressin", points: pts(["Healthy", "Patient 1", "Patient 2"], [820, 650, 175]) }], caption: "Figure 1. Urine osmolality before and after desmopressin. Plasma osmolality is normally about 290 mOsm/kg.", source: INV },
    questions: [
      ["3B", "Which diagnosis fits Patient 1?", ["The kidney does not respond to ADH.", "Too little ADH is released.", "Too much aldosterone is released.", "The loop of Henle is absent."], 1, "Urine concentrates once a drug activates the receptor, so the kidney works and the hormone was missing.", 4],
      ["3B", "At the end of water deprivation, before the injection, Patient 2 would most likely have:", ["low plasma ADH and low plasma sodium.", "high plasma ADH and high plasma sodium.", "low plasma ADH and high plasma sodium.", "normal plasma ADH and low plasma sodium."], 1, "The kidney ignores ADH. Water loss concentrates plasma, which drives ADH release further.", 2],
      ["2A", "Which second messenger rises in collecting duct cells of a healthy person after desmopressin?", ["cGMP", "cAMP", "IP₃", "Nitric oxide"], 1, "A stimulatory G protein activates adenylyl cyclase, which makes cAMP.", 1],
      ["3B", "Why is urine osmolality after eight hours without water a better starting point than a random sample?", ["It removes the effect of differing water intake.", "It raises kidney blood flow.", "It stops ADH release.", "It lowers plasma osmolality."], 0, "A person who drinks a lot has dilute urine for normal reasons. Withholding water puts everyone in a state that should call for ADH.", 3],
    ] },
  { id: "sci-viscosity", title: "Red cells and flow through a narrow tube", body: "The share of blood volume taken up by red cells is the hematocrit. To model small vessels, students pumped two blood samples through a rigid glass tube of radius 0.50 mm and length 10 cm at 37 °C. They set the pressure difference and collected the outflow for one minute. Flow stayed laminar throughout.\n\nSample 1 had a hematocrit of 40 percent and Sample 2 of 60 percent.",
    figure: { kind: "line", x_label: "Pressure difference (kPa)", y_label: "Flow (mL/min)", series: [{ label: "Hematocrit 40%", points: pts([1, 2, 3, 4, 5], [2, 4, 6, 8, 10]) }, { label: "Hematocrit 60%", points: pts([1, 2, 3, 4, 5], [1, 2, 3, 4, 5]) }], caption: "Figure 1. Flow against pressure difference for the two samples.", source: INV },
    questions: [
      ["4B", "How does the viscosity of Sample 2 compare with that of Sample 1?", ["Half as large", "The same", "Twice as large", "Sixteen times as large"], 2, "$Q = \\pi r^4\\Delta P/8\\eta L$. At equal pressure and geometry, half the flow means twice the viscosity.", 4],
      ["4B", "The tube is replaced with one of radius 0.25 mm. At 4 kPa, what is the flow of Sample 1?", ["0.5 mL/min", "1 mL/min", "2 mL/min", "4 mL/min"], 0, "Flow scales with $r^4$: $8 \\times (1/2)^4 = 0.5$ mL/min.", 2],
      ["4B", "If mean speed and radius stay the same, how does raising viscosity affect the chance of turbulence?", ["It rises, because the Reynolds number rises.", "It falls, because the Reynolds number falls.", "It does not change.", "It depends only on pressure."], 1, "$Re = \\rho v D/\\eta$. Higher viscosity lowers it, which favors laminar flow.", 1],
      ["4B", "Which feature of the data suggests each sample's viscosity was constant over this pressure range?", ["The two lines have different slopes.", "Each line is straight and passes through the origin.", "Flow never exceeds 10 mL/min in either of the two samples.", "The points are evenly spaced."], 1, "If viscosity changed with shear, flow would not be proportional to pressure and the line would curve.", 3],
    ] },
  { id: "sci-pet", title: "Planning a PET scan", body: "Fluorine-18 decays by positron emission. It is built into fluorodeoxyglucose (FDG), a glucose analog whose C-2 hydroxyl is replaced by fluorine. Cells that use a lot of glucose take up FDG through glucose transporters, and hexokinase phosphorylates it.\n\nEach emitted positron travels about a millimeter, meets an electron, and the pair annihilates. The scanner records photon pairs that arrive at opposite detectors at nearly the same time. A hospital tracked the activity of one batch.",
    figure: { kind: "line", x_label: "Time (min)", y_label: "Activity (MBq)", series: [{ label: "F-18 batch", points: pts([0, 55, 110, 165, 220, 275, 330], [400, 283, 200, 141, 100, 71, 50]) }], caption: "Figure 1. Activity of an F-18 batch after it was made.", source: INV },
    questions: [
      ["4E", "A patient needs 150 MBq at 1:40 pm. The batch is made at 10:00 am. What activity is needed at 10:00?", ["300 MBq", "450 MBq", "600 MBq", "900 MBq"], 2, "The half-life is 110 min. From 10:00 to 1:40 is 220 min, two half-lives, so $150 \\times 4 = 600$ MBq.", 2],
      ["4E", "What nucleus is left after F-18 decays?", ["O-18", "Ne-18", "F-17", "N-14"], 0, "Positron emission turns a proton into a neutron: Z falls from 9 to 8 and A stays 18.", 1],
      ["1D", "Why does phosphorylated FDG build up instead of moving on through glycolysis?", ["Hexokinase cannot act on it, so it stays unchanged until it diffuses back out of the cell.", "It lacks the C-2 hydroxyl needed for the next step, and its charge keeps it in the cell.", "It is exported as lactate.", "It inhibits glucose transporters."], 1, "Phosphoglucose isomerase needs the C-2 position to form the ketose. The phosphate stops it leaving.", 2],
      ["4E", "Why are the two photons emitted in nearly opposite directions?", ["Charge is conserved, so each photon must carry one particle's charge away.", "The pair has almost no momentum, so the photons' momenta must cancel.", "The detectors attract them.", "Photons repel each other."], 1, "Two photons of equal energy and opposite direction keep total momentum near zero.", 1],
    ] },
  { id: "sci-solvent", title: "Solvent and a substitution reaction", body: "A student followed the reaction of 1-bromobutane with sodium azide in five solvents:\n\n$$\\text{CH}_3(\\text{CH}_2)_3\\text{Br} + \\text{N}_3^- \\rightarrow \\text{CH}_3(\\text{CH}_2)_3\\text{N}_3 + \\text{Br}^-$$\n\nStarting concentrations and temperature were the same in each solvent. In a separate run, doubling azide alone doubled the initial rate, and doubling 1-bromobutane alone also doubled it. Rates were compared with the rate in methanol and plotted on a log scale.",
    figure: { kind: "bar", x_label: "Solvent", y_label: "log₁₀ (rate relative to methanol)", series: [{ label: "log relative rate", points: pts(["Methanol", "Water", "DMSO", "DMF", "Acetonitrile"], [0, 0.8, 3.1, 3.4, 3.7]) }], caption: "Figure 1. Rate in each solvent on a base-10 log scale.", source: INV },
    questions: [
      ["5D", "About how many times faster is the reaction in DMSO than in methanol?", ["3", "31", "300", "1,300"], 3, "$10^{3.1} \\approx 1{,}260$, or about 1,300 times.", 4],
      ["5D", "Why is the reaction slow in methanol?", ["Methanol forms hydrogen bonds to azide and lowers its reactivity.", "Methanol stabilizes a carbocation.", "Methanol cannot dissolve ions.", "Methanol is a stronger nucleophile than azide and reacts in its place."], 0, "Protic solvents cage the anion, which must be partly freed to attack. Polar aprotic solvents leave it bare.", 1],
      ["5E", "Both starting concentrations are doubled in DMSO. The initial rate becomes:", ["the same.", "2 times as large.", "4 times as large.", "8 times as large."], 2, "The rate is first order in each reactant, so $2 \\times 2 = 4$.", 2],
      ["5D", "Which substrate would best show whether the reaction inverts a stereocenter?", ["1-Bromobutane", "2-Bromo-2-methylpropane", "(S)-2-Bromobutane", "Bromomethane"], 2, "Only (S)-2-bromobutane has a single defined stereocenter at the reacting carbon, so inversion can be seen in the product.", 3],
    ] },
  { id: "sci-sleep", title: "Sleep and interference", body: "Volunteers learned 20 word pairs until they could recall them all. They were then randomly assigned to be tested after 12 hours that included a night's sleep or 12 hours awake. Half of each group learned a second list, pairing the same first words with new partners, just before the test. All were asked to recall the original pairs.",
    figure: { kind: "bar", x_label: "Second list before the test", y_label: "Original pairs recalled (%)", series: [{ label: "Slept", points: pts(["No second list", "Second list"], [86, 74], 3) }, { label: "Stayed awake", points: pts(["No second list", "Second list"], [78, 41], [3, 4]) }], caption: "Figure 1. Recall of original pairs. Error bars show standard error, 24 people per group.", source: INV },
    questions: [
      ["6B", "Which statement best describes the results?", ["Sleep helped equally with and without a second list.", "The benefit of sleep was larger when a second list was learned.", "The second list helped people who stayed awake.", "Sleep had no effect on recall."], 1, "The gap is 8 points without a second list and 33 with it. That is an interaction.", 4],
      ["6B", "The harm caused by the second list is an example of:", ["proactive interference.", "retroactive interference.", "source amnesia.", "the spacing effect."], 1, "New learning disrupts recall of older learning. Proactive interference runs the other way.", 1],
      ["6B", "The sleep group was tested in the morning and the awake group in the evening. How should this be addressed?", ["Test more word pairs, so that a small difference between the groups is easier to see.", "Add groups that learn and test at the same clock times with no 12-hour gap.", "Drop the second list.", "Let volunteers choose their group."], 1, "Time of day is a confound. Short-delay groups tested at each clock time show whether it alone changes recall.", 3],
      ["6B", "Recall of word pairs depends most on which type of memory and structure?", ["Procedural memory; cerebellum", "Declarative memory; hippocampus", "Procedural memory; basal ganglia", "Emotional memory; amygdala"], 1, "Word pairs are explicit facts, which need the hippocampus to be formed and consolidated.", 1],
    ] },
  { id: "sci-gradient", title: "Income, neighborhood and health", body: "Social scientists surveyed 6,000 adults once. Each person rated their own health and reported household income. Neighborhoods were scored for social capital using questions about trust and how often neighbors help one another. The researchers compared neighborhoods in the top and bottom thirds of that score.\n\nThe analysis adjusted for age and sex but not for occupation.",
    figure: { kind: "line", x_label: "Income group (1 lowest, 5 highest)", y_label: "Poor or fair health (%)", series: [{ label: "Low social capital", points: pts([1, 2, 3, 4, 5], [30, 24, 18, 13, 9]) }, { label: "High social capital", points: pts([1, 2, 3, 4, 5], [20, 17, 14, 11, 8]) }], caption: "Figure 1. Share of adults reporting poor or fair health.", source: INV },
    questions: [
      ["10A", "Which pattern do the data show?", ["Health improves only above a poverty line.", "Health improves at each step up in income, and the steps are larger where social capital is low.", "Health improves mostly at the top, and social capital matters most for the highest earners.", "Income and health are unrelated."], 1, "Every step up lowers the percentage, which is a gradient. The drop from group 1 to 5 is 21 points with low social capital and 12 with high.", 4],
      ["10A", "A critic says illness may lower income, not the reverse. Which study would address this best?", ["A larger one-time survey", "Following healthy adults of different incomes for years and recording who becomes ill", "Asking doctors for their opinions", "Repeating the same survey in one neighborhood and asking about income in more detail"], 1, "A longitudinal design sets income before illness. A one-time survey cannot show the order of events.", 3],
      ["9A", "A sociologist argues that the gradient persists because powerful groups control access to healthy work and housing. This view is closest to:", ["functionalism.", "conflict theory.", "symbolic interactionism.", "exchange theory."], 1, "It explains inequality by competition for resources between groups with unequal power.", 1],
      ["10A", "A person in income group 1 moves from a neighborhood with low social capital to one with high social capital. Based only on this study, one can conclude that:", ["their health will improve by about 10 points, because living among people with more social capital causes better health.", "people like them report poor health less often in such places, but the move itself may not cause a change.", "their income will rise.", "neighborhood does not matter."], 1, "The study is correlational and compares different people. It cannot promise an effect of moving for one person.", 2],
    ] },
  { id: "sci-bystander", title: "Who helps in an emergency?", body: "Participants sat alone in separate rooms and spoke with other people over an intercom. Each was told that the discussion included one, two or five people in total besides a person who later seemed to have a seizure. The other voices were recordings. Researchers recorded whether the participant left the room to find help before the seizure sounds ended.\n\nParticipants were assigned to group size at random and were told the full purpose of the study afterward.",
    figure: { kind: "bar", x_label: "Number of people thought to be able to help", y_label: "Participants who sought help (%)", series: [{ label: "Sought help", points: pts(["1 (alone)", "2", "5"], [84, 60, 32]) }], caption: "Figure 1. Share of participants who sought help before the sounds ended. The design and pattern follow Darley and Latané (1968).", source: "Numbers invented for practice; pattern as in Darley and Latané, 1968" },
    questions: [
      ["7B", "The results are best explained by:", ["social facilitation.", "diffusion of responsibility.", "groupthink.", "deindividuation."], 1, "Each person feels less responsible when others could act. Groupthink needs a group making a decision together.", 1],
      ["7B", "Why did participants sit in separate rooms?", ["So that only the belief that others were present could affect them", "To make the seizure louder", "To raise conformity", "To shorten the study by testing several participants at the same time"], 0, "If people could see calm faces, pluralistic ignorance could explain inaction. Separating them removes that route.", 3],
      ["7B", "What is the independent variable?", ["Whether help was sought, and how soon after the seizure began", "How many others the participant believed could help", "The loudness of the seizure", "The participant's personality"], 1, "Group size was set by the researchers. Help-seeking was measured.", 3],
      ["7B", "Which advice follows best from these findings for someone who needs help in a crowd?", ["Shout to everyone at once.", "Point to one person and ask them directly.", "Wait for a trained helper.", "Move toward the largest group."], 1, "Naming one person gives them clear responsibility, which counters diffusion.", 2],
    ] },
];

export const MORE_QUESTIONS: [string, ...Q][] = [
  ["4A", "A 2 kg block slides from rest down a frictionless ramp of height 5 m. What is its speed at the bottom? ($g = 10\\text{ m/s}^2$)", ["5 m/s", "10 m/s", "14 m/s", "50 m/s"], 1, "$mgh = \\tfrac12mv^2$, so $v = \\sqrt{2gh} = 10$ m/s. Mass cancels.", 2],
  ["4A", "A box moves at constant velocity while a 30 N horizontal force pushes it across a floor. What is the kinetic friction force?", ["0 N", "Less than 30 N", "30 N", "More than 30 N"], 2, "Constant velocity means no net force, so friction equals the push.", 1],
  ["4A", "A pulley system lifts a 600 N load with a 200 N pull. Ignoring friction, how much rope is pulled to raise the load 2 m?", ["2 m", "4 m", "6 m", "12 m"], 2, "Work in equals work out: $200d = 600 \\times 2$, so $d = 6$ m.", 2],
  ["4A", "A car's speed doubles. With the same braking force, its stopping distance becomes:", ["the same.", "2 times as long.", "4 times as long.", "8 times as long."], 2, "$Fd = \\tfrac12mv^2$, so distance scales with $v^2$.", 2],
  ["4B", "A gas is compressed to half its volume at constant temperature. What happens to the average kinetic energy of its molecules?", ["It halves.", "It stays the same.", "It doubles.", "It quadruples."], 1, "Average kinetic energy depends only on temperature. The pressure doubles because collisions are more frequent.", 1],
  ["4B", "What is the gauge pressure 10 m below the surface of a lake? (water 1000 kg/m³, $g = 10\\text{ m/s}^2$)", ["10 kPa", "100 kPa", "200 kPa", "1000 kPa"], 1, "$\\rho gh = 1000 \\times 10 \\times 10 = 10^5$ Pa. Absolute pressure would add the atmosphere.", 2],
  ["4B", "At the same temperature, how does the average speed of H₂ (2 g/mol) compare with that of O₂ (32 g/mol)?", ["The same", "4 times as fast", "8 times as fast", "16 times as fast"], 1, "Speed scales with $1/\\sqrt{M}$, and $\\sqrt{32/2} = 4$.", 2],
  ["4B", "A wooden block floats with 70% of its volume under water. What is its density?", ["300 kg/m³", "700 kg/m³", "1000 kg/m³", "1430 kg/m³"], 1, "The submerged fraction equals object density over fluid density.", 2],
  ["4C", "A 12 V battery drives current through 4 Ω and 2 Ω resistors in series. What is the voltage across the 4 Ω resistor?", ["2 V", "4 V", "8 V", "12 V"], 2, "$I = 12/6 = 2$ A, so $V = 2 \\times 4 = 8$ V.", 2],
  ["4C", "A dielectric is inserted into a capacitor that stays connected to a battery. What happens?", ["Charge rises; voltage is unchanged.", "Voltage rises; charge is unchanged.", "Both fall.", "Neither changes."], 0, "Capacitance rises and the battery fixes the voltage, so $Q = CV$ rises.", 1],
  ["4C", "In an electrolytic cell, which statement is true?", ["$\\Delta G$ is negative and the anode is negative.", "$\\Delta G$ is positive and the anode is positive.", "Reduction occurs at the anode.", "No external power is needed."], 1, "Electrolytic cells are driven by a power source that pulls electrons from the anode, making it positive. Oxidation still occurs there.", 1],
  ["4C", "Myelin raises conduction speed partly because it:", ["raises membrane capacitance and lowers resistance.", "lowers membrane capacitance and raises resistance.", "raises both.", "lowers both."], 1, "A thicker insulating layer stores less charge and leaks less, so current spreads further before it must be renewed.", 1],
  ["4C", "A 60 W device runs on 120 V. What is its resistance?", ["0.5 Ω", "2 Ω", "120 Ω", "240 Ω"], 3, "$R = V^2/P = 14400/60 = 240$ Ω.", 2],
  ["4D", "Light passes from water (n = 1.33) into glass (n = 1.50). Which is true?", ["It speeds up and bends away from the normal.", "It slows down and bends toward the normal.", "Its frequency falls.", "It is always totally reflected."], 1, "A higher index means a lower speed and a smaller angle. Frequency does not change, and total internal reflection needs a move to a lower index.", 1],
  ["4D", "A pipe closed at one end is 0.85 m long. What is its fundamental frequency? (sound 340 m/s)", ["100 Hz", "200 Hz", "400 Hz", "800 Hz"], 0, "$\\lambda = 4L = 3.4$ m, so $f = 340/3.4 = 100$ Hz.", 2],
  ["4D", "An ambulance moves toward a stationary listener. Compared with the emitted sound, the heard sound has:", ["a higher frequency and shorter wavelength.", "a higher frequency and longer wavelength.", "a higher speed only.", "a lower frequency."], 0, "Wavefronts bunch up ahead of the source. The speed of sound in air does not change.", 1],
  ["4D", "In ¹H NMR, how is a CH₃ group next to a CH₂ group split?", ["Singlet", "Doublet", "Triplet", "Quartet"], 2, "$n + 1$ rule: two neighboring hydrogens give three peaks.", 1],
  ["4D", "A lens has a power of −2 D. What are its type and focal length?", ["Converging, 0.5 m", "Diverging, −0.5 m", "Converging, 2 m", "Diverging, −2 m"], 1, "$P = 1/f$, so $f = -0.5$ m. A negative focal length means diverging.", 2],
  ["4E", "Which atom has the highest first ionization energy?", ["Na", "Mg", "Al", "Cl"], 3, "Ionization energy rises across a period as effective nuclear charge grows.", 1],
  ["4E", "What is the ground-state electron configuration of Fe³⁺?", ["[Ar]4s²3d³", "[Ar]3d⁵", "[Ar]4s¹3d⁴", "[Ar]3d⁶"], 1, "Fe is [Ar]4s²3d⁶. The 4s electrons leave first, then one 3d electron.", 1],
  ["4E", "An electron falls from n = 3 to n = 2 in one atom and n = 2 to n = 1 in another. Which photon has more energy?", ["3 → 2", "2 → 1", "They are equal", "Neither emits a photon"], 1, "Energy scales with $1/n_f^2 - 1/n_i^2$: 0.75 for 2 → 1 against 0.14 for 3 → 2.", 2],
  ["5A", "What is the pH of 0.001 M HCl?", ["1", "3", "4", "11"], 1, "HCl is a strong acid, so $[H^+] = 10^{-3}$ M.", 2],
  ["5A", "A person hyperventilates. What happens to blood pH, and why?", ["It falls, because CO₂ is retained.", "It rises, because CO₂ is lost and H⁺ is used up.", "It falls, because O₂ rises and drives H⁺ off hemoglobin.", "It does not change."], 1, "Losing CO₂ pulls CO₂ + H₂O ⇌ H⁺ + HCO₃⁻ to the left, which lowers H⁺.", 1],
  ["5A", "The $K_{sp}$ of a salt MX is $1 \\times 10^{-10}$. What is its molar solubility in pure water?", ["$1\\times10^{-10}$ M", "$1\\times10^{-5}$ M", "$5\\times10^{-11}$ M", "$2\\times10^{-5}$ M"], 1, "$K_{sp} = s^2$, so $s = 10^{-5}$ M.", 2],
  ["5A", "Which pair makes the best buffer at pH 7.2?", ["Acetic acid and acetate (pKa 4.8)", "H₂PO₄⁻ and HPO₄²⁻ (pKa 7.2)", "NH₄⁺ and NH₃ (pKa 9.2)", "HCl and Cl⁻"], 1, "Buffers work best near their pKa. HCl is a strong acid and does not buffer.", 1],
  ["5A", "A cell is placed in 0.30 M NaCl. Taking the cell's contents as 0.30 Osm, what happens?", ["It swells.", "It shrinks.", "It does not change.", "It bursts at once."], 1, "0.30 M NaCl gives about 0.60 Osm because it splits into two ions. The solution is hypertonic, so water leaves.", 2],
  ["5B", "Which molecule has the highest boiling point?", ["Propane", "Dimethyl ether", "Ethanol", "Propene"], 2, "Ethanol forms hydrogen bonds with itself. The others have similar mass but weaker forces.", 1],
  ["5B", "How many stereoisomers can a molecule with three different stereocenters and no symmetry have?", ["3", "6", "8", "9"], 2, "$2^n = 2^3 = 8$.", 2],
  ["5B", "How many σ and π bonds does propyne (CH₃–C≡CH) have?", ["6 σ and 2 π", "7 σ and 1 π", "8 σ and 0 π", "5 σ and 3 π"], 0, "Four C–H, one C–C and one σ in the triple bond make 6 σ. The triple bond adds 2 π.", 1],
  ["5C", "Two liquids boil at 78 °C and 82 °C. Which method separates them best?", ["Simple distillation", "Fractional distillation", "Filtration", "Extraction with water"], 1, "Boiling points less than about 25 °C apart need the many vaporization cycles of a fractionating column.", 1],
  ["5C", "A protein runs at 50 kDa on reducing SDS-PAGE and at 100 kDa on nonreducing SDS-PAGE. Which structure fits best?", ["One 100 kDa chain", "Two 50 kDa chains joined by a disulfide bond", "Two 50 kDa chains held only by hydrogen bonds", "Four 25 kDa chains"], 1, "SDS breaks noncovalent contacts in both gels. Only the reducing agent splits the pair, so the link is a disulfide.", 4],
  ["5C", "Which resin would best purify a protein with a tag of six histidines?", ["Cation-exchange", "Nickel affinity", "Size exclusion", "Hydrophobic interaction"], 1, "Histidine side chains coordinate nickel. Imidazole then releases the protein.", 1],
  ["5D", "Which is the strongest acid?", ["Ethanol", "Phenol", "Acetic acid", "Acetone"], 2, "Carboxylate spreads its charge over two oxygens. Approximate pKa: acetic acid 5, phenol 10, ethanol 16, acetone 20.", 1],
  ["5D", "An aldehyde reacts with one equivalent of an alcohol under acid catalysis to give a:", ["hemiacetal.", "acetal.", "ketal.", "carboxylic acid."], 0, "One alcohol gives a hemiacetal. A second equivalent gives the acetal.", 1],
  ["5D", "Which reagent reduces an ester to a primary alcohol?", ["NaBH₄ in ethanol", "LiAlH₄, then water", "PCC", "KMnO₄"], 1, "LiAlH₄ is strong enough for esters. NaBH₄ generally reduces only aldehydes and ketones, and the others oxidize.", 1],
  ["5D", "Triacylglycerol is treated with hot NaOH. What are the products?", ["Glycerol and fatty acid salts", "Glycerol and fatty acid methyl esters", "Sphingosine and fatty acids", "Glucose and fatty acids"], 0, "This is saponification, base hydrolysis of esters. The salts are soaps.", 1],
  ["5D", "Which sugar will not reduce Benedict's reagent?", ["Glucose", "Maltose", "Lactose", "Sucrose"], 3, "In sucrose both anomeric carbons are locked in the glycosidic bond, so neither ring can open.", 1],
  ["5E", "How much heat warms 100 g of water from 20 °C to 30 °C? ($c = 4.2$ J/g·°C)", ["420 J", "4,200 J", "8,400 J", "42,000 J"], 1, "$q = mc\\Delta T = 100 \\times 4.2 \\times 10$.", 2],
  ["5E", "For ATP hydrolysis, $\\Delta G^{\\circ\\prime}$ is about −30 kJ/mol, but in cells $\\Delta G$ is near −50 kJ/mol. Why?", ["Enzymes make $\\Delta G$ more negative.", "Cells keep ATP high relative to ADP and phosphate.", "The equilibrium constant is larger in cells.", "Cell temperature is far higher."], 1, "$\\Delta G = \\Delta G^{\\circ\\prime} + RT\\ln Q$, and Q is far below 1. Enzymes do not change $\\Delta G$.", 2],
  ["5E", "A first-order reaction has a half-life of 10 min. How much reactant remains after 40 min?", ["25%", "12.5%", "6.25%", "0%"], 2, "Four half-lives: $(1/2)^4 = 6.25\\%$.", 2],
  ["5E", "Liquid water evaporates from skin. For the water, the signs of $\\Delta H$ and $\\Delta S$ are:", ["both positive.", "both negative.", "$\\Delta H$ positive, $\\Delta S$ negative.", "$\\Delta H$ negative, $\\Delta S$ positive."], 0, "It absorbs heat, which cools the skin, and gas has more entropy.", 1],
  ["1A", "A peptide has the sequence Lys-Ala-Asp-Gly. What is its approximate net charge at pH 7?", ["−1", "0", "+1", "+2"], 1, "N-terminus +1, Lys +1, Asp −1, C-terminus −1.", 2],
  ["1B", "A drug binds the bacterial 50S subunit and blocks peptidyl transferase. Which step stops?", ["Transcription start", "Peptide bond formation", "tRNA charging", "mRNA splicing"], 1, "Peptidyl transferase is the rRNA activity in the large subunit that joins amino acids.", 1],
  ["1C", "In a population at Hardy–Weinberg equilibrium, 1 in 400 people has a recessive disease. About what fraction are carriers?", ["1 in 20", "1 in 10", "1 in 200", "1 in 40"], 1, "$q = 1/20$, so $2pq \\approx 2 \\times 0.95 \\times 0.05 = 0.095$, near 1 in 10.", 2],
  ["1D", "Which hormone state favors gluconeogenesis?", ["High insulin", "High glucagon", "High insulin and low cortisol", "Low glucagon"], 1, "Glucagon lowers fructose 2,6-bisphosphate, which releases the brake on fructose-1,6-bisphosphatase.", 1],
  ["3A", "A toxin blocks voltage-gated Na⁺ channels. What changes first in a stimulated axon?", ["The resting potential becomes positive.", "The rising phase of the action potential is lost.", "Repolarization is prolonged.", "Neurotransmitter release rises at the axon terminal."], 1, "Na⁺ entry drives depolarization. Rest is set mainly by K⁺ permeability.", 1],
  ["7C", "A dog drools at a bell after bell and food are paired. Later the bell alone is rung many times and drooling fades. The next day the bell brings brief drooling. This last effect is:", ["generalization.", "spontaneous recovery.", "discrimination.", "acquisition."], 1, "An extinguished response that returns after a rest is spontaneous recovery.", 1],
  ["7C", "A salesperson asks for a very large donation, is refused, then asks for a small one. This technique is:", ["foot-in-the-door.", "door-in-the-face.", "low-balling.", "peripheral persuasion."], 1, "A large request is refused first, which makes the smaller one seem reasonable. Foot-in-the-door goes from small to large.", 1],
  ["8A", "A teenager tries out several careers and beliefs without committing to any. In Marcia's terms this is:", ["foreclosure.", "moratorium.", "diffusion.", "achievement."], 1, "Moratorium is active exploration without commitment. Foreclosure is commitment without exploration.", 1],
  ["8A", "A student believes effort decides their grades. This is best described as:", ["an external locus of control.", "an internal locus of control.", "learned helplessness.", "a self-serving bias."], 1, "They place the cause of outcomes within themselves.", 1],
  ["8B", "A student credits an A to talent and blames an F on an unfair test. This is:", ["the fundamental attribution error.", "self-serving bias.", "the halo effect.", "the just-world belief."], 1, "Successes are given internal causes and failures external ones, which protects self-esteem.", 1],
  ["8B", "A manager refuses to hire qualified people from one ethnic group. This is best described as:", ["prejudice.", "discrimination.", "stereotyping.", "ethnocentrism."], 1, "Prejudice is an attitude and a stereotype is a belief. Discrimination is the action.", 1],
  ["8C", "A nurse smiles and speaks warmly at the bedside, then complains in the break room. Goffman would call the break room:", ["the front stage.", "the back stage.", "a total institution.", "a reference group."], 1, "Back stage is where people drop the performance they give to an audience.", 1],
  ["8C", "Hamilton's rule predicts that costly helping is most likely toward:", ["strangers.", "close relatives.", "rivals.", "larger groups."], 1, "Helping is favored when relatedness times benefit exceeds cost.", 1],
];

// Term decks: [category, term, meaning]
export const PSYCH_TERMS: [string, string, string][] = `6A|Absolute threshold|Lowest intensity detected 50% of the time.
6A|Signal detection theory|Detection depends on sensitivity (d′) and on the person's criterion for saying yes.
6A|Sensory adaptation|Receptors respond less to a constant stimulus. Compare habituation, which is a drop in behavioral response.
6A|Bottom-up processing|Perception built from the stimulus itself, piece by piece.
6A|Top-down processing|Perception guided by expectation and past experience.
6A|Gestalt principles|Rules for grouping: proximity, similarity, continuity, closure, common region.
6A|Feature detection|Brain cells respond to specific features. Color uses the parvocellular pathway for detail and color; motion uses the magnocellular pathway.
6A|Place theory|Pitch is coded by where the basilar membrane vibrates. High pitch near the base, low pitch near the apex.
6A|Binocular cues|Depth cues that need both eyes: retinal disparity and convergence.
6A|Monocular cues|Depth cues that need one eye: relative size, interposition, motion parallax, linear perspective.
6A|Vestibular sense|Balance and head movement from the semicircular canals, utricle and saccule.
6A|Gate control theory|Non-painful input, such as rubbing, can block pain signals in the spinal cord.
6B|Selective attention|Focusing on one input while ignoring others.
6B|Cocktail party effect|Noticing personally relevant words, such as your name, in an unattended channel.
6B|Inattentional blindness|Missing something obvious because attention is elsewhere.
6B|Change blindness|Failing to notice a change between two views.
6B|Working memory (Baddeley)|Phonological loop, visuospatial sketchpad, episodic buffer and central executive.
6B|Serial position effect|First items (primacy) and last items (recency) are recalled best.
6B|Encoding specificity|Recall is best when the setting or state matches that of learning.
6B|Semantic memory|Facts and meanings. Episodic memory holds personal events. Both are declarative.
6B|Implicit memory|Memory without awareness: skills, priming and conditioning.
6B|Source monitoring error|Remembering the information but not where it came from.
6B|Long-term potentiation|Lasting strengthening of a synapse after repeated use. NMDA receptors are key.
6B|Functional fixedness|Seeing an object only in its usual role, which blocks solutions.
6B|Mental set|Sticking to a strategy that worked before.
6B|Confirmation bias|Seeking or favoring evidence that fits what you believe.
6B|Fluid intelligence|Solving new problems. Falls with age, while crystallized intelligence (knowledge) holds or grows.
6B|Linguistic relativity|The Sapir–Whorf idea that language shapes thought.
6B|Nativist theory of language|Chomsky: people are born with a language acquisition device.
6B|Sleep stages|N1 theta waves; N2 spindles and K-complexes; N3 delta waves; REM low, mixed waves with dreaming and muscle atonia.
6B|Circadian rhythm|About a 24-hour cycle set by the suprachiasmatic nucleus. Melatonin comes from the pineal gland.
6C|Yerkes–Dodson law|Performance is best at moderate arousal. Harder tasks need less.
6C|Lazarus theory|Appraisal of the event comes first and leads to emotion and arousal.
6C|Universal emotions (Ekman)|Happiness, sadness, fear, anger, surprise, disgust, contempt.
6C|Primary and secondary appraisal|Primary: is this a threat? Secondary: can I cope with it?
6C|Problem-focused coping|Acting on the stressor itself. Emotion-focused coping manages the feelings instead.
6C|Limbic system|Hippocampus (memory), amygdala (fear), hypothalamus (drives), and parts of thalamus and cortex.
7A|Big Five traits|Openness, conscientiousness, extraversion, agreeableness, neuroticism (OCEAN).
7A|Id, ego and superego|Freud: pleasure, reality and morality.
7A|Drive-reduction theory|Behavior aims to relieve internal needs and restore homeostasis.
7A|Incentive theory|Behavior is pulled by external rewards.
7A|Maslow's hierarchy|Physiological, safety, love and belonging, esteem, self-actualization.
7A|Major depressive disorder|At least two weeks of low mood or loss of interest, with other symptoms.
7A|Bipolar I|At least one manic episode. Bipolar II has hypomania and major depression.
7A|Generalized anxiety disorder|Excess worry about many things for at least six months.
7A|OCD|Obsessions are intrusive thoughts. Compulsions are acts done to relieve them.
7A|Somatic symptom disorder|Physical symptoms with excessive thoughts or worry about them.
7A|Personality disorder clusters|A odd, B dramatic, C anxious.
7A|Parkinson's disease|Loss of dopamine neurons in the substantia nigra.
7A|Alzheimer's disease|Memory loss with amyloid plaques and tau tangles; low acetylcholine.
7A|Heritability|Share of variation in a population due to genes. It says nothing about one person.
7B|Conformity|Changing behavior to match a group (Asch).
7B|Normative influence|Going along to be liked. Informational influence is going along because others seem right.
7B|Compliance|Changing behavior after a request. Obedience follows an order from authority (Milgram).
7B|Group polarization|Group discussion pushes views further in the direction they already leaned.
7B|Groupthink|The wish for agreement overrides a realistic look at options.
7B|Deindividuation|Loss of self-awareness in a group, especially when anonymous.
7B|Anomie|Weak or missing social norms, often during rapid change (Durkheim).
7B|Folkways, mores and taboos|Mild customs, morally weighty norms and forbidden acts.
7B|Labeling theory|People become deviant partly because others label them so.
7B|Differential association|Deviance is learned from others.
7B|Strain theory|Deviance comes from a gap between goals and the means to reach them (Merton).
7B|Primary socialization|Learning norms early, mainly from family. Secondary socialization comes later, from school, peers and work.
7C|Classical conditioning|A neutral stimulus paired with an unconditioned one comes to cause a response.
7C|Operant conditioning|Behavior changes because of its consequences.
7C|Shaping|Reinforcing closer and closer steps toward a behavior.
7C|Fixed interval schedule|First response after a set time is rewarded. Gives a scalloped curve.
7C|Variable ratio schedule|Reward after an unpredictable number of responses. Highest steady rate.
7C|Premack principle|A preferred activity can reinforce a less preferred one.
7C|Observational learning|Learning by watching a model (Bandura's Bobo doll).
7C|Latent learning|Learning that shows only when there is a reason to use it (Tolman).
7C|Instinctive drift|Trained behavior slides back toward instinct.
7C|Elaboration likelihood model|Central route: argument quality. Peripheral route: surface cues.
7C|Cognitive dissonance|Discomfort when behavior and belief clash, often eased by changing the belief.
7C|Foot-in-the-door|A small request first makes a larger one more likely.
7C|Self-efficacy|Belief that you can do a specific task.
8A|Self-esteem|How you value yourself overall.
8A|Looking-glass self|Cooley: we see ourselves as we think others see us.
8A|Mead's I and me|The I acts and responds. The me holds what society expects.
8A|Reference group|A group people compare themselves with.
8A|Vygotsky's zone of proximal development|Tasks a learner can do with help.
8A|Erikson: adolescence|Identity versus role confusion.
8A|Kohlberg's levels|Preconventional (punishment, reward), conventional (approval, law), postconventional (rights, principles).
8A|Role conflict|Clash between two roles. Role strain is tension within one role.
8B|Actor–observer bias|Own behavior is put down to the situation, others' behavior to character.
8B|Halo effect|One good trait colors the view of the rest.
8B|Just-world hypothesis|Belief that people get what they deserve.
8B|Stereotype content model|Groups are judged on warmth and competence.
8B|Ethnocentrism|Judging other cultures by your own standards. Cultural relativism judges them on their own terms.
8B|Stigma|Strong disapproval of a trait or group.
8B|Institutional discrimination|Unfair treatment built into the rules or practices of an organization.
8C|Ascribed status|Given at birth. Achieved status is earned. Master status dominates the others.
8C|Primary group|Small, close and lasting. Secondary groups are larger and goal-directed.
8C|Bureaucracy (Weber)|Hierarchy, division of labor, written rules, impersonality, hiring on merit.
8C|McDonaldization|Spread of efficiency, calculability, predictability and control.
8C|Impression management|Shaping how others see you (Goffman's front and back stage).
8C|Inclusive fitness|Own reproduction plus help given to relatives.
8C|Strange situation|Ainsworth's test of attachment.
9A|Functionalism|Society is a set of parts that keep it stable (Durkheim).
9A|Conflict theory|Society is shaped by competition for limited resources (Marx).
9A|Symbolic interactionism|Society is built from everyday symbols and interactions (Mead).
9A|Social constructionism|What we treat as real is agreed on by people.
9A|Exchange–rational choice|People weigh costs and benefits in their relationships.
9A|Hidden curriculum|Norms and values taught in school without being stated.
9A|Medicalization|Treating a human condition as a medical problem.
9A|Sick role|Parsons: ill people are excused from duties but should try to get well.
9A|Material culture|Physical objects. Symbolic culture is ideas, language and values.
9A|Culture lag|Ideas change more slowly than technology.
9A|Secularization|Religion loses influence in society.
9B|Dependency ratio|People too young or old to work compared with working-age people.
9B|Fertility and fecundity|Fertility is actual births. Fecundity is the capacity to have children.
9B|Malthusian view|Population outgrows food supply.
9B|Push and pull factors|Reasons to leave a place, and reasons to go to another.
9B|Urbanization|A growing share of people live in cities. Gentrification is wealthier people moving into poorer areas.
9B|Race and ethnicity|Race is socially defined by perceived physical traits; ethnicity by shared culture.
9B|Relative deprivation|Feeling worse off compared with others. It can spark social movements.
10A|Social capital|Value from networks and trust.
10A|Cultural capital|Knowledge, tastes and credentials that bring advantage (Bourdieu).
10A|Social reproduction|Inequality passed from one generation to the next.
10A|Intersectionality|Overlapping identities create distinct forms of disadvantage.
10A|Absolute and relative poverty|Lacking basic needs, or having far less than others in the same society.
10A|Intergenerational mobility|Change in class between parents and children. Intragenerational is within one life.
10A|Meritocracy|Status based on ability and effort.
10A|Environmental injustice|Poor or minority areas bear more pollution and hazard.
10A|Health disparity|A difference in health tied to social disadvantage.`.split("\n").map((l) => l.split("|") as [string, string, string]);

export const LAB_TERMS: [string, string, string][] = `5C|Western blot|Finds a **protein** with antibodies after gel separation.
5C|Southern and northern blot|Southern finds **DNA**, northern finds **RNA**, both with complementary probes.
1B|PCR|Copies DNA in cycles: denature near 95 °C, anneal near 55 °C, extend near 72 °C. *n* cycles give about $2^n$ copies.
1B|RT-PCR and qPCR|RT-PCR makes cDNA from RNA first. qPCR tracks copying in real time; a lower Ct means more starting template.
1B|Sanger sequencing|Dideoxynucleotides lack a 3′-OH and stop the chain at each base.
1B|CRISPR–Cas9|A guide RNA leads Cas9 to cut matching DNA. The cell repairs it by joining ends or copying a template.
1B|Gel electrophoresis of DNA|DNA is negative and moves toward the positive electrode. Small pieces go farthest.
5C|ELISA|Antibodies linked to an enzyme give a color that measures antigen or antibody.
5C|Isoelectric focusing|Proteins move through a pH gradient and stop where pH equals pI.
5C|Native PAGE|Separates folded proteins by charge, size and shape. Complexes stay together.
5C|Reducing agents in SDS-PAGE|β-Mercaptoethanol or DTT breaks disulfide bonds.
5C|Affinity chromatography|Binds a target with a specific ligand, then releases it with free ligand or a change in conditions.
5C|HPLC, normal and reverse phase|Normal: polar column, nonpolar compounds leave first. Reverse: nonpolar column, polar compounds leave first.
5C|Gas chromatography|Separates volatile compounds. Lower boiling point usually elutes first.
4D|UV–visible spectroscopy|Detects conjugated systems. More conjugation absorbs longer wavelengths. $A = \\varepsilon cl$.
4D|Mass spectrometry|Gives mass-to-charge ratio. The M+2 peak is about 1/3 of M for one Cl and equal to M for one Br.
4D|¹H NMR landmarks|Aldehyde 9–10 ppm, aromatic 6.5–8, next to O 3–4, alkyl 0–3. Carboxylic acid 10–12.
2A|Flow cytometry|Counts and sorts single cells by size and fluorescent labels.
2A|Fluorescence recovery (FRAP)|Bleaches a spot and times the return of color to measure membrane mobility.
1C|Pedigree clues|Skips generations: recessive. Every affected child has an affected parent: dominant. Mostly males: X-linked recessive. Only through mothers: mitochondrial.
1A|Edman degradation|Removes and identifies one amino acid at a time from the N-terminus.
7A|Independent and dependent variables|Researchers set the independent variable and measure the dependent one.
7A|Confounding variable|Something linked to both variables that could explain the result.
7A|Mediator and moderator|A mediator explains how an effect happens. A moderator changes how strong it is.
7A|Internal and external validity|Internal: the design supports cause. External: the result applies elsewhere.
7A|Reliability|Consistent results. A reliable measure can still be invalid.
7A|Double-blind|Neither participants nor researchers know the groups.
7A|Placebo control|Shows the effect of expecting treatment.
7A|Type I and type II error|Type I: false positive, rate α. Type II: false negative, rate β. Power is $1-\\beta$.
7A|p value|Chance of data at least this extreme if there were no real effect. It is not the chance that the null is true.
7A|95% confidence interval|A range made by a method that captures the true value 95% of the time. If it includes no effect, the result is not significant at 0.05.
7A|Standard deviation and standard error|SD describes the spread of data. SE $= SD/\\sqrt{n}$ describes how precise the mean is.
7A|Normal distribution|68% within 1 SD, 95% within 2, 99.7% within 3.
7A|Skew|The mean is pulled toward the tail. The median resists outliers.
7A|Correlation coefficient|$r$ runs from −1 to 1. It shows strength and direction, never cause.
7A|t test, ANOVA, chi-square|t test: two means. ANOVA: three or more means. Chi-square: counts in categories.
7A|Cross-sectional and longitudinal|One point in time, or the same people over time.
7A|Case–control and cohort|Case–control starts from outcome and looks back. Cohort starts from exposure and looks ahead.
7A|Randomized controlled trial|Random assignment balances confounders. Best single design for cause.
7A|Selection and attrition bias|Selection: the sample is not representative. Attrition: people who leave differ from those who stay.
7A|Hawthorne effect|People change because they know they are watched.
7A|Social desirability bias|Answers are shaded to look good.
7A|Sensitivity and specificity|Sensitivity: share of sick people who test positive. Specificity: share of healthy people who test negative.
7A|Incidence and prevalence|Incidence: new cases over time. Prevalence: all existing cases.
7A|Ethics: Belmont principles|Respect for persons, beneficence, justice.
7A|Institutional review board|Checks human studies for ethics before they start.`.split("\n").map((l) => l.replace(/\\\\/g, "\\").split("|") as [string, string, string]);
