// Firebase Services Configuration
// This file contains the initial services data that should be added to Firebase Firestore

/**
 * Initial Services Data Structure for Firebase
 * 
 * To set up your Firebase services collection:
 * 1. Go to Firebase Console > Firestore Database
 * 2. Create a collection called 'services'
 * 3. Add documents using the data structure below
 * 4. Each service should have a unique ID (auto-generated or custom)
 */

export const initialServices = [
  // Home Services
  {
    name: 'Plumbing',
    category: 'Home Services',
    description: 'Professional plumbing services including repairs, installations, and maintenance',
    basePrice: 50,
    priceUnit: 'per hour',
    isActive: true,
    icon: 'build',
    tags: ['plumbing', 'repairs', 'installation', 'emergency']
  },
  {
    name: 'Electrical Work',
    category: 'Home Services',
    description: 'Complete electrical wiring, repair, and installation services',
    basePrice: 75,
    priceUnit: 'per hour',
    isActive: true,
    icon: 'flash',
    tags: ['electrical', 'wiring', 'repairs', 'installation']
  },
  {
    name: 'AC Installation',
    category: 'HVAC',
    description: 'Professional AC installation and maintenance services',
    basePrice: 200,
    priceUnit: 'per service',
    isActive: true,
    icon: 'snow',
    tags: ['hvac', 'ac', 'installation', 'maintenance']
  },
  {
    name: 'Carpentry',
    category: 'Home Services',
    description: 'Custom furniture, repairs, and woodwork services',
    basePrice: 60,
    priceUnit: 'per hour',
    isActive: true,
    icon: 'hammer',
    tags: ['carpentry', 'furniture', 'woodwork', 'repairs']
  },
  {
    name: 'Painting',
    category: 'Home Services',
    description: 'Interior and exterior painting services',
    basePrice: 40,
    priceUnit: 'per hour',
    isActive: true,
    icon: 'brush',
    tags: ['painting', 'interior', 'exterior', 'decoration']
  },
  
  // Cleaning Services
  {
    name: 'House Cleaning',
    category: 'Cleaning',
    description: 'Deep cleaning and regular house cleaning services',
    basePrice: 30,
    priceUnit: 'per hour',
    isActive: true,
    icon: 'water',
    tags: ['cleaning', 'house', 'deep cleaning', 'regular']
  },
  {
    name: 'Office Cleaning',
    category: 'Cleaning',
    description: 'Professional office and commercial space cleaning',
    basePrice: 35,
    priceUnit: 'per hour',
    isActive: true,
    icon: 'business',
    tags: ['cleaning', 'office', 'commercial', 'janitorial']
  },
  
  // Appliance Services
  {
    name: 'Appliance Repair',
    category: 'Repair Services',
    description: 'Repair services for home appliances including washing machines, refrigerators, etc.',
    basePrice: 100,
    priceUnit: 'per service',
    isActive: true,
    icon: 'cog',
    tags: ['appliance', 'repair', 'washing machine', 'refrigerator']
  },
  
  // Beauty & Wellness
  {
    name: 'Salon at Home',
    category: 'Beauty & Wellness',
    description: 'Professional salon services at your doorstep',
    basePrice: 150,
    priceUnit: 'per service',
    isActive: true,
    icon: 'cut',
    tags: ['beauty', 'salon', 'haircut', 'home service']
  },
  {
    name: 'Spa & Massage',
    category: 'Beauty & Wellness',
    description: 'Relaxing spa and massage therapy services',
    basePrice: 300,
    priceUnit: 'per session',
    isActive: true,
    icon: 'body',
    tags: ['spa', 'massage', 'wellness', 'relaxation']
  },
  
  // Vehicle Services
  {
    name: 'Car Wash',
    category: 'Vehicle Services',
    description: 'Professional car washing and detailing services',
    basePrice: 50,
    priceUnit: 'per service',
    isActive: true,
    icon: 'car',
    tags: ['car', 'wash', 'detailing', 'cleaning']
  },
  {
    name: 'Vehicle Repair',
    category: 'Vehicle Services',
    description: 'Car and bike repair and maintenance services',
    basePrice: 100,
    priceUnit: 'per hour',
    isActive: true,
    icon: 'car-sport',
    tags: ['vehicle', 'repair', 'car', 'bike', 'maintenance']
  },
  
  // IT & Tech Services
  {
    name: 'Computer Repair',
    category: 'IT Services',
    description: 'Computer hardware and software repair services',
    basePrice: 80,
    priceUnit: 'per hour',
    isActive: true,
    icon: 'desktop',
    tags: ['computer', 'repair', 'it', 'tech support']
  },
  {
    name: 'Smart Home Setup',
    category: 'IT Services',
    description: 'Smart home device installation and configuration',
    basePrice: 120,
    priceUnit: 'per service',
    isActive: true,
    icon: 'home',
    tags: ['smart home', 'iot', 'installation', 'tech']
  },
  
  // Tutoring & Education
  {
    name: 'Home Tutoring',
    category: 'Education',
    description: 'Professional tutoring services for various subjects',
    basePrice: 50,
    priceUnit: 'per hour',
    isActive: true,
    icon: 'book',
    tags: ['tutoring', 'education', 'teaching', 'home tutor']
  },
  
  // Pet Services
  {
    name: 'Pet Grooming',
    category: 'Pet Services',
    description: 'Professional pet grooming and care services',
    basePrice: 80,
    priceUnit: 'per service',
    isActive: true,
    icon: 'paw',
    tags: ['pet', 'grooming', 'dog', 'cat']
  },
  {
    name: 'Pet Training',
    category: 'Pet Services',
    description: 'Professional pet training and behavior modification',
    basePrice: 100,
    priceUnit: 'per session',
    isActive: true,
    icon: 'paw',
    tags: ['pet', 'training', 'dog training', 'behavior']
  },
  
  // Moving & Packing
  {
    name: 'Packers & Movers',
    category: 'Moving Services',
    description: 'Professional packing and moving services',
    basePrice: 500,
    priceUnit: 'per service',
    isActive: true,
    icon: 'cube',
    tags: ['moving', 'packing', 'relocation', 'shifting']
  },
  
  // Pest Control
  {
    name: 'Pest Control',
    category: 'Home Services',
    description: 'Professional pest control and fumigation services',
    basePrice: 150,
    priceUnit: 'per service',
    isActive: true,
    icon: 'bug',
    tags: ['pest control', 'fumigation', 'insects', 'termite']
  },
  
  // Gardening
  {
    name: 'Gardening Services',
    category: 'Home Services',
    description: 'Lawn care, gardening, and landscaping services',
    basePrice: 40,
    priceUnit: 'per hour',
    isActive: true,
    icon: 'leaf',
    tags: ['gardening', 'lawn care', 'landscaping', 'plants']
  }
];

/**
 * Function to batch upload services to Firebase
 * Run this once to populate your Firebase database
 */
export const uploadServicesToFirebase = async (db) => {
  const { collection, doc, setDoc } = require('firebase/firestore');
  
  try {
    if (__DEV__) {
      console.log('Starting to upload services to Firebase...');
    }
    
    for (const service of services) {
      await addDoc(collection(db, 'services'), service);
      if (__DEV__) {
        console.log(`✓ Uploaded: ${service.name}`);
      }
    }
    
    if (__DEV__) {
      console.log('All services uploaded successfully!');
    }
    return { success: true, count: initialServices.length };
  } catch (error) {
    console.error('Error uploading services:', error);
    return { success: false, error };
  }
};

/**
 * Firestore Database Structure:
 * 
 * services (collection)
 *   ├── plumbing (document)
 *   │   ├── name: "Plumbing"
 *   │   ├── category: "Home Services"
 *   │   ├── description: "..."
 *   │   ├── basePrice: 50
 *   │   ├── priceUnit: "per hour"
 *   │   ├── isActive: true
 *   │   ├── icon: "build"
 *   │   └── tags: ["plumbing", "repairs", ...]
 *   │
 *   ├── electrical-work (document)
 *   │   └── ...
 *   │
 *   └── ... (other services)
 * 
 * serviceProviders (collection)
 *   ├── {userId} (document)
 *   │   ├── selectedServices: ["plumbing", "electrical-work"]
 *   │   ├── customPricing: {
 *   │   │   "plumbing": 60,
 *   │   │   "electrical-work": 80
 *   │   │ }
 *   │   └── ... (other provider data)
 */
