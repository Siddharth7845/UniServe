// GENERATED from the file of the same name in src/lib/ by `npm run sync:server`. Do not edit by hand.
const PROGRAMMES = [
  {
    id: "B.Tech",
    label: "B.Tech (Bachelor of Technology)",
    years: 4,
    level: "UG",
    branchLabel: "Branch",
    branches: [
      "Civil Engineering",
      "Computer Science and Engineering",
      "Electrical Engineering",
      "Electronics and Communication Engineering",
      "Information Technology",
      "Mechanical Engineering",
      "Robotics and Artificial Intelligence"
    ]
  },
  { id: "B.Arch", label: "B.Arch (Bachelor of Architecture)", years: 5, level: "UG" },
  { id: "BCA", label: "BCA (Bachelor of Computer Applications)", years: 3, level: "UG" },
  { id: "BBA", label: "BBA (Bachelor of Business Administration)", years: 3, level: "UG" },
  { id: "B.Voc (Interior Design)", label: "B.Voc (Interior Design)", years: 3, level: "UG" },
  { id: "B.Com (Entrepreneurship)", label: "B.Com (Entrepreneurship)", years: 3, level: "UG" },
  {
    id: "M.Tech",
    label: "M.Tech (Master of Technology)",
    years: 2,
    level: "PG",
    branchLabel: "Specialisation",
    branches: [
      "Computer Science and Engineering",
      "Computer Science and Information Technology",
      "Electronics and Communication Engineering",
      "Environmental Science and Engineering",
      "Power Engineering",
      "Production Engineering",
      "Structural Engineering"
    ]
  },
  { id: "MBA", label: "MBA (Master of Business Administration)", years: 2, level: "PG" },
  {
    id: "MBA (IE&VD)",
    label: "MBA (Innovation, Entrepreneurship & Venture Development)",
    years: 2,
    level: "PG"
  },
  { id: "MCA", label: "MCA (Master of Computer Applications)", years: 2, level: "PG" },
  {
    id: "PG Diploma",
    label: "PG / Advanced Diploma (1 year)",
    years: 1,
    level: "PG",
    branchLabel: "Course",
    branches: [
      "Data Science and Analytics",
      "E-Mobility",
      "Industrial Safety (Advanced Diploma)",
      "Machine Learning and Artificial Intelligence",
      "Project Management",
      "Smart Manufacturing",
      "VLSI Design"
    ]
  },
  {
    id: "Ph.D",
    label: "Ph.D (Doctor of Philosophy)",
    years: 6,
    level: "Doctoral",
    branchLabel: "Faculty",
    branches: [
      "Business Administration",
      "Civil Engineering",
      "Computer Science and Engineering",
      "Electrical Engineering",
      "Electronics and Communication Engineering",
      "Mechanical Engineering"
    ]
  }
];
function findProgramme(id) {
  return PROGRAMMES.find((programme) => programme.id === id);
}
function ordinalYear(year) {
  const suffix = year === 1 ? "st" : year === 2 ? "nd" : year === 3 ? "rd" : "th";
  return `${year}${suffix} year`;
}
function suggestBatch(programme, year, today = /* @__PURE__ */ new Date()) {
  const sessionStart = today.getMonth() >= 6 ? today.getFullYear() : today.getFullYear() - 1;
  const admitted = sessionStart - (year - 1);
  return `${admitted}-${admitted + programme.years}`;
}
function checkStudyDetails(input) {
  const programme = findProgramme(typeof input.course === "string" ? input.course.trim() : void 0);
  if (!programme) return { ok: false, error: "Choose your course." };
  let branch;
  if (programme.branches) {
    const wanted = typeof input.branch === "string" ? input.branch.trim() : "";
    branch = programme.branches.find((candidate) => candidate === wanted);
    if (!branch) {
      return { ok: false, error: `Choose your ${(programme.branchLabel ?? "branch").toLowerCase()}.` };
    }
  }
  const year = Number(input.year);
  if (!Number.isInteger(year) || year < 1 || year > programme.years) {
    return { ok: false, error: "Choose your year of study." };
  }
  return {
    ok: true,
    value: {
      course: programme.id,
      branch,
      year,
      programme: branch ? `${programme.id} ${branch}` : programme.id
    }
  };
}
export {
  PROGRAMMES,
  checkStudyDetails,
  findProgramme,
  ordinalYear,
  suggestBatch
};
