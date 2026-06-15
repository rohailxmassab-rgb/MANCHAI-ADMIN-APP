import { initializeApp } from 'firebase/app';
import { getFirestore, getDocs, collection, getDoc, doc } from 'firebase/firestore';

const app = initializeApp({
  projectId: "ai-studio-bf04826f-05cc-4c77-a1f4-84300f16f0e9"
});
const db = getFirestore(app);

async function test() {
  console.log("Fetching primary document...");
  const primaryDoc = await getDoc(doc(db, 'featured_content', 'primary'));
  console.log("Primary:", primaryDoc.exists() ? primaryDoc.data() : "Not found");

  console.log("Fetching vegetarian document...");
  const vegDoc = await getDoc(doc(db, 'featured_content', 'vegetarian'));
  console.log("Vegetarian:", vegDoc.exists() ? vegDoc.data() : "Not found");
  
  console.log("Fetching vegetarians document...");
  const vegsDoc = await getDoc(doc(db, 'featured_content', 'vegetarians'));
  console.log("Vegetarians:", vegsDoc.exists() ? vegsDoc.data() : "Not found");

  console.log("Fetching primary items...");
  const pi = await getDocs(collection(db, 'featured_content', 'primary', 'items'));
  console.log("Primary Items:", pi.docs.map(d => ({id: d.id, ...d.data()})));

  console.log("Fetching vegetarian items...");
  const vi = await getDocs(collection(db, 'featured_content', 'vegetarian', 'items'));
  console.log("Vegetarian Items:", vi.docs.map(d => ({id: d.id, ...d.data()})));
  
  console.log("Fetching vegetarians items...");
  const vis = await getDocs(collection(db, 'featured_content', 'vegetarians', 'items'));
  console.log("Vegetarians Items:", vis.docs.map(d => ({id: d.id, ...d.data()})));
  
}

test().then(() => process.exit(0)).catch(console.error);
