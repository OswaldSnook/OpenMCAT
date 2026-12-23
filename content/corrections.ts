// Textbook questions whose printed answer key is wrong, or that cannot be answered as they stand on their own.
// `seed()` applies these on install and on update, and regrades answers already given.

// Changed from the OpenStax original: the key, and an explanation of why
export const CORRECTED: Record<string, { answer: number; explanation: string }> = {
  "osx-m42151-fs-id2713007": { answer: 1, explanation: "Friction does $W = Fd = (10\\text{ N})(0.10\\text{ m}) = 1\\text{ J}$ of work against the dart, so $30 - 1 = 29$ J is left as kinetic energy. (The textbook's printed key says 28 J, which is a mistake.)" },
  "osx-m42208-fs-id2174516": { answer: 1, explanation: "The plunger's pressure is $P = F/A = 440/(\\pi (0.028)^2) \\approx 1.8\\times10^5$ Pa. Starting from rest, Bernoulli gives $P = \\tfrac12\\rho v^2$, so $v = \\sqrt{2P/\\rho} \\approx 19$ m/s. (The textbook's printed key says 12 m/s, which is a mistake.)" },
  "osx-m42474-fs-id1560818": { answer: 2, explanation: "$m = -d_i/d_o = +2$, so $d_i = -20$ cm. Then $\\tfrac1f = \\tfrac1{10} - \\tfrac1{20} = \\tfrac1{20}$ and $f = 20$ cm, a concave mirror. (The textbook's printed key says 10 cm, which is a mistake.)" },
  "osx-m66477-fs-id1414909": { answer: 2, explanation: "Diploid (2n) means two full sets of chromosomes, so a diploid cell has twice as many as a haploid (n) cell. In humans that is 46 and 23. (The textbook's printed key says half, which is a mistake.)" },
  "osx-m66481-fs-id1466552": { answer: 3, explanation: "The FtsZ ring marks the middle of the cell and gathers the material for a septum, which grows inward and becomes the new cell walls. A cell plate forms in dividing plant cells. (The textbook's printed key says cell plate, which is a mistake.)" },
  "osx-m66508-fs-id1404412": { answer: 3, explanation: "Modifying a protein can change what it does, and the protein can be a transcription factor or a histone. Acetylating histones, for example, loosens chromatin and raises transcription. (The textbook's printed key says protein function only, which is a mistake.)" },
  "osx-m66514-fs-id1685167": { answer: 3, explanation: "Knowing a person's genome helps with all three: matching transplants, finding inherited disease and estimating the risk to their children. (The textbook's printed key says only the first, which is a mistake.)" },
  "osx-m66611-fs-idm126918432": { answer: 2, explanation: "The coronal (frontal) plane separates front from back, which is ventral from dorsal. A transverse plane separates upper from lower. (The textbook's printed key says transverse, which is a mistake.)" },
  "osx-m66612-fs-idp135609056": { answer: 0, explanation: "Diffusion is fastest across a short distance, so thin, flat squamous cells suit it best. They line the alveoli and the capillaries. Columnar cells are tall and suit absorption and secretion. (The textbook's printed key says columnar, which is a mistake.)" },
  "osx-m66673-fs-idm37463664": { answer: 1, explanation: "The seminal vesicles make most of the volume of semen, about 60 to 70 percent. The seminiferous tubules make sperm, which are only a small part of it. (The textbook's printed key says seminiferous tubules, which is a mistake.)" },
  "osx-m66674-fs-idm71478992": { answer: 1, explanation: "Rising estrogen rebuilds the endometrium in the proliferative phase, before ovulation. Progesterone then maintains it and makes it ready for implantation in the secretory phase. (The textbook's printed key says progesterone, which is a mistake.)" },
  "osx-m46281-fs-id320806": { answer: 3, explanation: "Osteogenic cells are the stem cells of bone and the only bone cells that divide. They become osteoblasts, and osteoblasts trapped in matrix become osteocytes, which do not divide. (The textbook's printed key says osteocytes, which is a mistake.)" },
  "osx-m46551-fs-id2321808": { answer: 0, explanation: "The pulmonary circulation carries blood through the lungs, where it takes up oxygen and gives off carbon dioxide. The bronchial circulation feeds the lung tissue itself. (The textbook's printed key says respiratory, which is a mistake.)" },
  "osx-m46545-fs-id1525443": { answer: 1, explanation: "In the chloride shift, bicarbonate and chloride trade places across the red cell membrane, which keeps the charge balanced. In the tissues bicarbonate leaves and chloride enters; in the lungs it runs the other way. (The textbook's printed key says chloride leaves the erythrocyte, which is a mistake.)" },
  "osx-m90151-fs-idm164262560": { answer: 3, explanation: "The flag is material culture. Ideas attached to it, such as bravery and freedom, are nonmaterial culture. (The textbook's printed key says language, which is a mistake.)" },
};

// Same question, without a mention of others the student cannot see
export const REWORDED: Record<string, [string, string]> = {
  "osx-m42308-fs-id2543029": ["For questions 25–27, suppose that the electrostatic", "Suppose that the electrostatic"],
  "osx-m42310-fs-id1541667": [" Use this information to answer questions 31–32.", ""],
  "osx-m82229-fs-idp87990016": [" described in this chapter", ""],
  "osx-m82285-fs-idm127432976": ["was *not* listed as a barrier", "is *not* a common barrier"],
};

export const WITHDRAWN: string[] = [
  // Rely on a figure, setup or earlier question that is not shown
  "osx-m42306-fs-id2026590", "osx-m42306-fs-id2143149", "osx-m42308-fs-id1185370", "osx-m42356-fs-id1635797",
  "osx-m42395-fs-id1679446", // Says work is needed to insert a dielectric at fixed voltage; the field pulls it in
  "osx-m42493-fs-id3539800", // A telescope of two concave lenses
  "osx-m42563-fs-id2345857", // Asks for a wavelength, answers in GHz
  "osx-m42596-fs-id1746170", // The same question twice
  "osx-m66643-fs-idm30541680", // Rejects actin and myosin overlap as the basis of muscle tension
  "osx-m46032-fs-id1087021", // Says the ribosome is not mostly RNA
  "osx-m46673-fs-id1985735", // The endocardial tubes fuse to form the heart tube
  "osx-m90151-fs-idm29183856", // Offers both xenophobia and ethnophobia for the same definition
  "osx-m90184-fs-id1299634", // Uses intragenerational mobility for siblings; the MCAT means one person's lifetime
  "osx-m46023-fs-id1514835", // Cytosol holds the dissolved substances, so the chlorinated water fits better than the plain water of the key
  "osx-m46281-fs-id1521592", // The diaphysis contains compact bone as well as fat stores
  "osx-m46281-fs-id1419507", // Lamellae are in both kinds of bone, like the lacunae of the key
  "osx-m46587-fs-id2006177", // Offers an alpha blocker for anxiety; beta blockers are the ones used
  "osx-m46700-fs-id1236458", // Follicle cells do enlarge in a goiter, as another choice says
  "osx-m46664-fs-id2481331", // Smooth muscle has gap junctions too
  "osx-m46502-fs-id2068193", // Calls it false that stretching the stomach starts long reflexes
  "osx-m46493-fs-id1863134", // Amino acids can become acetyl CoA, glucose or ketones
  "osx-m46467-fs-id1615824", // Names one food as best for weight loss
  "osx-m66461-fs-id1242488", // Says a light switch involves no energy transformation
  "osx-m66386-eip-758", // Counts DNA carried by phages, which is transduction, as transformation
  "osx-m66390-eip-794", // Names DNA pol II; pol III, which copies the genome, is not a choice
  "osx-m66392-eip-338", // Losing proofreading raises mutations a lot, not slightly
  "osx-m66523-fs-idp1822224", // The population given as numbers is not in equilibrium either
  "osx-m66535-fs-idm138486528", // The key is a true statement and two others are false
  "osx-m66537-fs-idp41822000", // Phage therapy does not treat viral disease either
  "osx-m66615-fs-idp230293872", // Calls the horse a pseudo-ruminant
  "osx-m66617-fs-idm42106064", // Says most protein is digested in the stomach; it is the small intestine, which is split over two choices
  "osx-m66621-eip-981", // Voltage-gated channels do not maintain the resting potential either
  "osx-m66404-fs-idm75363216", // Says Merkel's disks are only in hairless skin; the book itself says both
  "osx-m66661-fs-idm77856336", // The kidneys and the nephrons also make renin
  "osx-m82226-fs-idp74921088", // An obesity rate that has changed since
  "osx-m82176-fs-id1352957", // The adrenal glands regulate fluid as well, through aldosterone
  "osx-m90153-fs-id1555851", // Globalization fits as well as diffusion
  "osx-m90154-fs-id1314616", // Functionalism fits the American Dream at least as well
  "osx-m90183-fs-id2667975", // A meritocracy allows the most mobility by definition
  "osx-m90196-fs-id2620520", // Racism and prejudice fit as well
  "osx-m90215-fs-id1327418", // Informal education fits as well
  "osx-m90231-fs-id1248891", // The United Nations set the goals, not the WHO
  "osx-m58838-fs-id1172100837488", // Eukaryotic genomes are also linear and double stranded
];
