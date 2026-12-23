// Exam structure. Codes, short titles, weights and timings are facts taken from the AAMC outline:
// https://students-residents.aamc.org/prepare-mcat-exam/whats-mcat-exam
export type SectionId = "CP" | "CARS" | "BB" | "PS";

export const SECTIONS: { id: SectionId; name: string; short: string; questions: number; minutes: number }[] = [
  { id: "CP", name: "Chemical and Physical Foundations", short: "Chem/Phys", questions: 59, minutes: 95 },
  { id: "CARS", name: "Critical Analysis and Reasoning Skills", short: "CARS", questions: 53, minutes: 90 },
  { id: "BB", name: "Biological and Biochemical Foundations", short: "Bio/Biochem", questions: 59, minutes: 95 },
  { id: "PS", name: "Psychological, Social, and Biological Foundations", short: "Psych/Soc", questions: 59, minutes: 95 },
];

// weight = approximate share of its section for the whole foundational concept, split evenly over its categories
export const CATEGORIES: { id: string; section: SectionId; title: string; weight: number }[] = [
  { id: "1A", section: "BB", title: "Proteins and amino acids", weight: 14 },
  { id: "1B", section: "BB", title: "Gene to protein", weight: 14 },
  { id: "1C", section: "BB", title: "Heredity and genetic diversity", weight: 14 },
  { id: "1D", section: "BB", title: "Bioenergetics and metabolism", weight: 13 },
  { id: "2A", section: "BB", title: "Cells, membranes and tissues", weight: 7 },
  { id: "2B", section: "BB", title: "Prokaryotes and viruses", weight: 7 },
  { id: "2C", section: "BB", title: "Cell division and development", weight: 6 },
  { id: "3A", section: "BB", title: "Nervous and endocrine systems", weight: 12 },
  { id: "3B", section: "BB", title: "Organ systems", weight: 13 },
  { id: "4A", section: "CP", title: "Motion, forces, work and energy", weight: 8 },
  { id: "4B", section: "CP", title: "Fluids and gases", weight: 8 },
  { id: "4C", section: "CP", title: "Electrochemistry and circuits", weight: 8 },
  { id: "4D", section: "CP", title: "Light and sound", weight: 8 },
  { id: "4E", section: "CP", title: "Atoms, nuclear decay and periodicity", weight: 8 },
  { id: "5A", section: "CP", title: "Water, acids and solutions", weight: 12 },
  { id: "5B", section: "CP", title: "Bonding and intermolecular forces", weight: 12 },
  { id: "5C", section: "CP", title: "Separations and purification", weight: 12 },
  { id: "5D", section: "CP", title: "Organic and biological molecules", weight: 12 },
  { id: "5E", section: "CP", title: "Thermodynamics and kinetics", weight: 12 },
  { id: "6A", section: "PS", title: "Sensation and perception", weight: 9 },
  { id: "6B", section: "PS", title: "Attention, cognition, memory, language", weight: 8 },
  { id: "6C", section: "PS", title: "Emotion and stress", weight: 8 },
  { id: "7A", section: "PS", title: "Individual influences on behavior", weight: 12 },
  { id: "7B", section: "PS", title: "Social influences on behavior", weight: 12 },
  { id: "7C", section: "PS", title: "Learning, attitudes, behavior change", weight: 11 },
  { id: "8A", section: "PS", title: "Self-identity", weight: 7 },
  { id: "8B", section: "PS", title: "Social thinking", weight: 7 },
  { id: "8C", section: "PS", title: "Social interactions", weight: 6 },
  { id: "9A", section: "PS", title: "Social structure and institutions", weight: 8 },
  { id: "9B", section: "PS", title: "Demographics", weight: 7 },
  { id: "10A", section: "PS", title: "Social inequality", weight: 5 },
  { id: "CARS", section: "CARS", title: "Passage reasoning", weight: 100 },
];

export const categoryById = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));
export const sectionOf = (cat?: string | null): SectionId | null => (cat && categoryById[cat]?.section) || null;

export const BOOKS: { repo: string; file: string; slug: string; title: string; chapters: [RegExp, string][] }[] = [
  { repo: "biology-bundle", file: "biology-2e", slug: "biology-2e", title: "Biology 2e", chapters: [
    [/Chemical Foundation/, "5B"], [/Biological Macromolecules/, "1A"], [/Cell Structure|Plasma Membranes|Cell Communication/, "2A"],
    [/^Metabolism|Cellular Respiration/, "1D"], [/Cell Reproduction/, "2C"], [/Meiosis|Mendel|Modern Understandings|Evolution of Populations|Origin of Species/, "1C"],
    [/DNA Structure|Genes and Proteins|Gene Expression|Biotechnology/, "1B"], [/^Viruses|Prokaryotes/, "2B"],
    [/Nervous System|Endocrine/, "3A"], [/Sensory Systems/, "6A"], [/Digestive|Musculoskeletal|Respiratory System|Circulatory|Osmotic|Immune|Basic Form/, "3B"], [/Animal Reproduction/, "2C"] ] },
  { repo: "college-physics-bundle", file: "college-physics-2e", slug: "college-physics-2e", title: "College Physics 2e", chapters: [
    [/Kinematics|Dynamics: Force|Newton's Laws|Work, Energy|Statics and Torque|Momentum and Collisions|Uniform Circular/, "4A"], [/Fluid/, "4B"],
    [/Temperature, Kinetic/, "4B"], [/^Heat|^Thermodynamics/, "5E"], [/Oscillatory|Hearing|Electromagnetic Waves|Optics|Optical/, "4D"],
    [/Electric|Circuits|^Magnetism/, "4C"], [/Atomic Physics|Quantum Physics|Nuclear/, "4E"] ] },
  { repo: "chemistry-bundle", file: "chemistry-2e", slug: "chemistry-2e", title: "Chemistry 2e", chapters: [
    [/Atoms, Molecules|Electronic Structure|Nuclear/, "4E"], [/Composition of Substances|Stoichiometry/, "4E"], [/Thermochemistry|^Thermodynamics|Kinetics|Fundamental Equilibrium/, "5E"],
    [/Bonding|Covalent|Liquids/, "5B"], [/^Gases/, "4B"], [/Solutions and|Acid-Base|Other Reaction/, "5A"], [/Electrochemistry/, "4C"], [/Organic/, "5D"] ] },
  { repo: "organic-chemistry", file: "organic-chemistry", slug: "organic-chemistry", title: "Organic Chemistry", chapters: [
    [/Structure and Bonding|Polar Covalent|Stereochemistry|Overview of Organic/, "5B"], [/Alkyl Halides|Alcohols|Aldehydes|Carboxylic|Carbonyl|Amines|Carbohydrates|Lipids|Nucleic|Thiols/, "5D"],
    [/Amino Acids/, "1A"], [/Metabolic/, "1D"], [/Structure Determination|Ultraviolet/, "4D"] ] },
  { repo: "anatomy-physiology", file: "anatomy-and-physiology-2e", slug: "anatomy-and-physiology-2e", title: "Anatomy and Physiology 2e", chapters: [
    [/Cellular Level|Tissue Level/, "2A"], [/Nervous|Endocrine/, "3A"], [/Integumentary|Bone Tissue|Joints|Muscle Tissue|Cardiovascular|Lymphatic|Respiratory|Digestive|Urinary|Fluid, Electrolyte/, "3B"],
    [/Metabolism/, "1D"], [/Reproductive|Development/, "2C"] ] },
  { repo: "psychology", file: "psychology-2e", slug: "psychology-2e", title: "Psychology 2e", chapters: [
    [/Research/, "7A"], [/Biopsychology/, "3A"], [/Consciousness|Thinking|Memory/, "6B"], [/Sensation/, "6A"], [/^Learning/, "7C"], [/Lifespan/, "8A"], [/Emotion|Stress/, "6C"],
    [/Personality|Disorders|Therapy/, "7A"], [/Social Psychology/, "7B"] ] },
  { repo: "introduction-sociology", file: "introduction-sociology-3e", slug: "introduction-sociology-3e", title: "Introduction to Sociology 3e", chapters: [
    [/Introduction to Sociology|Culture|Society and Social|Religion|Education|Government|Health and Medicine|Relationships/, "9A"], [/Sociological Research/, "9A"], [/Socialization|Deviance|Groups/, "7B"],
    [/Stratification|Global Inequality/, "10A"], [/Race|Gender|Aging|Population|Social Movements/, "9B"] ] },
  { repo: "microbiology", file: "microbiology", slug: "microbiology", title: "Microbiology", chapters: [
    [/The Cell|Prokaryotic Diversity|Acellular|Microbial Growth/, "2B"], [/Microbial Metabolism/, "1D"], [/Biochemistry of the Genome|Mechanisms of Microbial Genetics|Modern Applications/, "1B"], [/Host Defenses/, "3B"] ] },
];

// Wikipedia articles used as AI context (CC BY-SA 4.0)
export const WIKI: Record<string, string[]> = {
  "1A": ["Amino acid", "Protein structure", "Protein folding", "Enzyme", "Enzyme kinetics", "Michaelis–Menten kinetics", "Enzyme inhibitor", "Allosteric regulation", "Cooperativity", "Isoelectric point", "Peptide bond", "Hemoglobin", "Denaturation (biochemistry)"],
  "1B": ["DNA", "DNA replication", "Transcription (biology)", "Translation (biology)", "Genetic code", "RNA splicing", "Lac operon", "DNA repair", "Epigenetics", "Polymerase chain reaction", "Histone", "MicroRNA"],
  "1C": ["Mendelian inheritance", "Hardy–Weinberg principle", "Meiosis", "Genetic linkage", "Epistasis", "Mutation", "Genetic drift", "Natural selection", "X-linked recessive inheritance", "Nondisjunction"],
  "1D": ["Glycolysis", "Gluconeogenesis", "Citric acid cycle", "Oxidative phosphorylation", "Electron transport chain", "Pentose phosphate pathway", "Beta oxidation", "Glycogenolysis", "Glycogenesis", "Fatty acid synthesis", "Ketone bodies", "Urea cycle", "Adenosine triphosphate"],
  "2A": ["Cell membrane", "Fluid mosaic model", "Osmosis", "Active transport", "Na+/K+-ATPase", "Mitochondrion", "Endoplasmic reticulum", "Golgi apparatus", "Cytoskeleton", "Cell junction", "Epithelium", "G protein-coupled receptor"],
  "2B": ["Gram stain", "Bacterial conjugation", "Transformation (genetics)", "Transduction (genetics)", "Virus", "Lysogenic cycle", "Retrovirus", "Prion", "Plasmid", "Bacterial growth"],
  "2C": ["Mitosis", "Cell cycle", "Apoptosis", "Oncogene", "Tumor suppressor gene", "Gametogenesis", "Gastrulation", "Germ layer", "Stem cell"],
  "3A": ["Action potential", "Resting potential", "Nernst equation", "Synapse", "Neurotransmitter", "Myelin", "Autonomic nervous system", "Hypothalamic–pituitary–adrenal axis", "Insulin", "Glucagon", "Aldosterone", "Vasopressin", "Thyroid hormones", "Parathyroid hormone"],
  "3B": ["Cardiac cycle", "Oxygen–hemoglobin dissociation curve", "Nephron", "Renin–angiotensin system", "Loop of Henle", "Sliding filament theory", "Sarcomere", "Innate immune system", "Adaptive immune system", "Antibody", "Digestion", "Pulmonary alveolus", "Bone remodeling", "Lymphatic system"],
  "4A": ["Newton's laws of motion", "Projectile motion", "Friction", "Torque", "Work (physics)", "Conservation of energy", "Mechanical advantage", "Center of mass"],
  "4B": ["Bernoulli's principle", "Hagen–Poiseuille equation", "Buoyancy", "Viscosity", "Continuity equation", "Ideal gas law", "Kinetic theory of gases", "Dalton's law", "Henry's law", "Hydrostatics"],
  "4C": ["Coulomb's law", "Electric field", "Capacitor", "Ohm's law", "Series and parallel circuits", "Galvanic cell", "Electrolytic cell", "Standard electrode potential", "Lorentz force"],
  "4D": ["Doppler effect", "Sound intensity", "Standing wave", "Snell's law", "Total internal reflection", "Thin lens", "Curved mirror", "Diffraction", "Beer–Lambert law", "Infrared spectroscopy", "Nuclear magnetic resonance spectroscopy", "Polarization (waves)"],
  "4E": ["Radioactive decay", "Half-life", "Photoelectric effect", "Bohr model", "Electron configuration", "Periodic trends", "Ionization energy", "Electronegativity", "Mass spectrometry", "Quantum number"],
  "5A": ["Acid dissociation constant", "Henderson–Hasselbalch equation", "Buffer solution", "Titration", "PH", "Solubility equilibrium", "Common-ion effect", "Colligative properties", "Osmotic pressure"],
  "5B": ["Covalent bond", "Intermolecular force", "Hydrogen bond", "VSEPR theory", "Orbital hybridisation", "Resonance (chemistry)", "Chirality (chemistry)", "Stereoisomerism", "Conformational isomerism", "Formal charge"],
  "5C": ["Distillation", "Liquid–liquid extraction", "Thin-layer chromatography", "Column chromatography", "High-performance liquid chromatography", "Gel electrophoresis", "SDS-PAGE", "Affinity chromatography", "Western blot", "Size-exclusion chromatography"],
  "5D": ["SN1 reaction", "SN2 reaction", "Aldol reaction", "Nucleophilic acyl substitution", "Carbohydrate", "Glycosidic bond", "Lipid", "Nucleotide", "Carboxylic acid", "Aldehyde", "Phenols", "Steroid", "Saponification"],
  "5E": ["Gibbs free energy", "Entropy", "Enthalpy", "Hess's law", "Chemical kinetics", "Rate equation", "Activation energy", "Arrhenius equation", "Chemical equilibrium", "Le Chatelier's principle", "Catalysis", "Laws of thermodynamics", "Calorimetry"],
  "6A": ["Weber–Fechner law", "Signal detection theory", "Absolute threshold", "Gestalt psychology", "Visual system", "Retina", "Hair cell", "Olfaction", "Nociception", "Vestibular system", "Proprioception", "Depth perception"],
  "6B": ["Attention", "Piaget's theory of cognitive development", "Working memory", "Long-term memory", "Forgetting curve", "Serial-position effect", "Heuristic (psychology)", "Confirmation bias", "Theory of multiple intelligences", "Language acquisition", "Broca's area", "Sleep", "Circadian rhythm", "Interference theory"],
  "6C": ["James–Lange theory", "Cannon–Bard theory", "Two-factor theory of emotion", "Limbic system", "Stress (biology)", "General adaptation syndrome", "Coping"],
  "7A": ["Big Five personality traits", "Maslow's hierarchy of needs", "Drive theory", "Schizophrenia", "Major depressive disorder", "Bipolar disorder", "Dopamine hypothesis of schizophrenia", "Twin study", "Addiction", "Correlation does not imply causation"],
  "7B": ["Social facilitation", "Bystander effect", "Groupthink", "Group polarization", "Conformity", "Asch conformity experiments", "Milgram experiment", "Deindividuation", "Social loafing", "Socialization", "Deviance (sociology)", "Social norm"],
  "7C": ["Classical conditioning", "Operant conditioning", "Reinforcement", "Observational learning", "Elaboration likelihood model", "Cognitive dissonance", "Habituation", "Social cognitive theory"],
  "8A": ["Self-concept", "Self-efficacy", "Locus of control", "Identity (social science)", "Erikson's stages of psychosocial development", "Lawrence Kohlberg's stages of moral development", "Looking-glass self", "Reference group"],
  "8B": ["Attribution (psychology)", "Fundamental attribution error", "Self-serving bias", "Stereotype", "Stereotype threat", "Prejudice", "Self-fulfilling prophecy", "Just-world hypothesis", "Halo effect"],
  "8C": ["Role theory", "Impression management", "Dramaturgy (sociology)", "Attachment theory", "Altruism", "Kin selection", "Social support", "Discrimination", "Mate choice"],
  "9A": ["Structural functionalism", "Conflict theories", "Symbolic interactionism", "Social constructionism", "Rational choice theory", "Feminist theory", "Sick role", "Medicalization", "Cultural capital", "Bureaucracy", "Culture shock", "Social institution"],
  "9B": ["Demographic transition", "Urbanization", "Ageism", "Human migration", "Fertility rate", "Social movement", "Globalization", "Race (human categorization)", "Gender"],
  "10A": ["Social stratification", "Social mobility", "Social class", "Meritocracy", "Intersectionality", "Health equity", "Residential segregation in the United States", "Social reproduction", "Environmental justice", "Relative deprivation"],
};
