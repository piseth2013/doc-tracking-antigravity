import React, { useState, useEffect } from 'react';
import { auth, db, storage } from './firebase';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from 'firebase/auth';
import {
  collection,
  addDoc,
  onSnapshot,
  query,
  orderBy,
  updateDoc,
  doc,
  serverTimestamp,
  setDoc,
  getDoc,
  deleteDoc
} from 'firebase/firestore';
import {
  ref,
  uploadBytes,
  getDownloadURL,
  deleteObject
} from 'firebase/storage';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FileText,
  CheckCircle,
  XCircle,
  Clock,
  Plus,
  LogOut,
  LayoutDashboard,
  Loader2,
  Upload,
  Eye,
  Maximize2,
  X,
  User,
  Shield,
  Trash2,
  UserCheck,
  UserX,
  Users,
  Edit2
} from 'lucide-react';

// --- Constants ---

// Predefined admin email addresses
const ADMIN_EMAILS = [
  "admin@ministry.gov.kh",
  "admin@example.com"
  // Add more admin emails here
];

const USER_ROLES = [
  {
    title: "Technical Officer",
    level: "Working Staff",
    description: "Drafts content and justification.",
    canApprove: false
  },
  {
    title: "Deputy Director (DD)",
    level: "Mid-Management",
    description: "Initial technical review and coherence check.",
    canApprove: true
  },
  {
    title: "Director (D)",
    level: "Department Head",
    description: "Ensures policy aligns with the Department's mandate.",
    canApprove: true
  },
  {
    title: "Director General (DG)",
    level: "Senior Management",
    description: "Final administrative, budgetary, and policy vetting before Cabinet level.",
    canApprove: true
  },
  {
    title: "Legal Unit",
    level: "Department",
    description: "Conducts strict legal review and compliance check.",
    canApprove: true
  },
  {
    title: "Secretary of State (SoS)",
    level: "Executive/Political Appointee",
    description: "High-level endorsement and presentation preparation.",
    canApprove: true
  },
  {
    title: "Line Minister",
    level: "Executive Head",
    description: "Final internal authorization for official submission.",
    canApprove: true
  },
];

// Helper function to check if email is admin
const isAdminEmail = (email) => {
  return ADMIN_EMAILS.includes(email?.toLowerCase());
};

const WORKFLOW_STEPS = {
  "Drafting Complete": {
    allowedRole: "Deputy Director (DD)",
    nextStatus: "Pending: Director Review",
    actionLabel: "Approve for Director",
    rejectStatus: "Returned to Officer",
    color: "bg-blue-500/20 text-blue-300 border-blue-500/50"
  },
  "Pending: Director Review": {
    allowedRole: "Director (D)",
    nextStatus: "Pending: DG Review",
    actionLabel: "Approve for DG",
    rejectStatus: "Returned to DD",
    color: "bg-indigo-500/20 text-indigo-300 border-indigo-500/50"
  },
  "Pending: DG Review": {
    allowedRole: "Director General (DG)",
    nextStatus: "Pending: Internal Legal Review",
    actionLabel: "Approve for Legal",
    rejectStatus: "Returned to Director",
    color: "bg-purple-500/20 text-purple-300 border-purple-500/50"
  },
  "Pending: Internal Legal Review": {
    allowedRole: "Legal Unit",
    nextStatus: "Legal Compliance Certified",
    actionLabel: "Certify Compliance",
    rejectStatus: "Returned to DG",
    color: "bg-yellow-500/20 text-yellow-300 border-yellow-500/50"
  },
  "Legal Compliance Certified": {
    allowedRole: "Secretary of State (SoS)",
    nextStatus: "Pending: Ministerial Sign-off",
    actionLabel: "Endorse for Minister",
    rejectStatus: "Returned to Legal",
    color: "bg-orange-500/20 text-orange-300 border-orange-500/50"
  },
  "Pending: Ministerial Sign-off": {
    allowedRole: "Line Minister",
    nextStatus: "Authorized for External Submission",
    actionLabel: "Authorize Submission",
    rejectStatus: "Returned to SoS",
    color: "bg-pink-500/20 text-pink-300 border-pink-500/50"
  },
  "Authorized for External Submission": {
    allowedRole: null, // End of workflow
    nextStatus: null,
    actionLabel: null,
    color: "bg-green-500/20 text-green-300 border-green-500/50"
  },
  "Returned": {
    color: "bg-red-500/20 text-red-300 border-red-500/50"
  }
};

// --- Components ---

const AuthForm = ({ onLogin }) => {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [selectedRoleIndex, setSelectedRoleIndex] = useState(0);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (isLogin) {
        await signInWithEmailAndPassword(auth, email, password);
      } else {
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        const user = userCredential.user;
        const roleData = USER_ROLES[selectedRoleIndex];

        // Check if user is admin by email
        const userIsAdmin = isAdminEmail(user.email);

        // Create user profile in Firestore
        await setDoc(doc(db, "users", user.uid), {
          email: user.email,
          role: userIsAdmin ? "Admin" : roleData.title,
          level: userIsAdmin ? "System Administrator" : roleData.level,
          description: userIsAdmin ? "Full system access - can manage all documents and override workflow." : roleData.description,
          canApprove: userIsAdmin ? true : roleData.canApprove,
          isAdmin: userIsAdmin,
          approved: userIsAdmin ? true : false, // Admins auto-approved
          createdAt: serverTimestamp()
        });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-panel p-8 w-full max-w-md relative overflow-hidden"
      >
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-cyan-500 to-purple-500" />
        <h2 className="text-3xl font-bold mb-6 text-center text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-purple-400">
          {isLogin ? 'Welcome Back' : 'Join Antigravity'}
        </h2>

        {error && (
          <div className="bg-red-500/20 border border-red-500/50 text-red-200 p-3 rounded-lg mb-4 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-slate-800/50 border border-slate-700 rounded-lg px-4 py-2 focus:outline-none focus:border-cyan-500 text-white transition-colors"
              placeholder="you@example.com"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-slate-800/50 border border-slate-700 rounded-lg px-4 py-2 focus:outline-none focus:border-cyan-500 text-white transition-colors"
              placeholder="••••••••"
              required
            />
          </div>

          {!isLogin && (
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Role & Level</label>
              <div className="relative">
                <select
                  value={selectedRoleIndex}
                  onChange={(e) => setSelectedRoleIndex(Number(e.target.value))}
                  className="w-full bg-slate-800/50 border border-slate-700 rounded-lg px-4 py-2 focus:outline-none focus:border-cyan-500 text-white appearance-none transition-colors"
                >
                  {USER_ROLES.map((role, index) => (
                    <option key={index} value={index} className="bg-slate-800 text-white">
                      {role.title}
                    </option>
                  ))}
                </select>
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-slate-400">
                  <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z" /></svg>
                </div>
              </div>
              <div className="mt-2 p-3 bg-slate-800/50 rounded-lg border border-slate-700/50">
                <div className="text-xs text-cyan-400 font-semibold mb-1">
                  {USER_ROLES[selectedRoleIndex].level}
                </div>
                <div className="text-xs text-slate-400">
                  {USER_ROLES[selectedRoleIndex].description}
                </div>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-gradient-to-r from-cyan-600 to-purple-600 hover:from-cyan-500 hover:to-purple-500 text-white font-bold py-2 px-4 rounded-lg transition-all transform hover:scale-[1.02] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
          >
            {loading ? <Loader2 className="animate-spin h-5 w-5" /> : (isLogin ? 'Sign In' : 'Sign Up')}
          </button>
        </form>

        <div className="mt-6 text-center">
          <button
            onClick={() => setIsLogin(!isLogin)}
            className="text-slate-400 hover:text-white text-sm transition-colors"
          >
            {isLogin ? "Don't have an account? Sign Up" : "Already have an account? Sign In"}
          </button>
        </div>
      </motion.div>
    </div>
  );
};

const StatusBadge = ({ status }) => {
  // Default style if status not found in WORKFLOW_STEPS
  let style = 'bg-slate-500/20 text-slate-300 border-slate-500/50';

  if (WORKFLOW_STEPS[status]) {
    style = WORKFLOW_STEPS[status].color;
  } else if (status.startsWith("Returned") || status === 'Rejected') {
    style = WORKFLOW_STEPS["Returned"].color;
  } else if (status === 'Pending') { // Fallback for old data
    style = WORKFLOW_STEPS["Drafting Complete"].color;
  }

  const icons = {
    "Drafting Complete": <FileText className="w-3 h-3 mr-1" />,
    "Pending: Director Review": <User className="w-3 h-3 mr-1" />,
    "Pending: DG Review": <User className="w-3 h-3 mr-1" />,
    "Pending: Internal Legal Review": <Shield className="w-3 h-3 mr-1" />,
    "Legal Compliance Certified": <CheckCircle className="w-3 h-3 mr-1" />,
    "Pending: Ministerial Sign-off": <User className="w-3 h-3 mr-1" />,
    "Authorized for External Submission": <CheckCircle className="w-3 h-3 mr-1" />,
    "Returned": <XCircle className="w-3 h-3 mr-1" />
  };

  // Helper to get icon based on status string
  const getIcon = (s) => {
    if (icons[s]) return icons[s];
    if (s.startsWith("Returned") || s === 'Rejected') return icons["Returned"];
    return <Clock className="w-3 h-3 mr-1" />;
  };

  return (
    <span className={`flex items-center px-2 py-1 rounded-full text-xs border ${style} whitespace-nowrap`}>
      {getIcon(status)}
      {status}
    </span>
  );
};

// Pending Approval Screen for unapproved users
const PendingApproval = ({ user, userProfile }) => {
  return (
    <div className="flex items-center justify-center min-h-screen p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-panel p-8 w-full max-w-md text-center"
      >
        <div className="mb-6">
          <UserCheck className="w-16 h-16 mx-auto text-yellow-400 mb-4" />
          <h2 className="text-2xl font-bold text-white mb-2">Account Pending Approval</h2>
          <p className="text-slate-400">Your account is awaiting administrator approval.</p>
        </div>

        <div className="bg-slate-800/50 rounded-lg p-4 mb-6 text-left">
          <div className="text-sm text-slate-400 mb-1">Email</div>
          <div className="text-white font-medium mb-3">{user.email}</div>

          <div className="text-sm text-slate-400 mb-1">Requested Role</div>
          <div className="text-cyan-400 font-medium">{userProfile?.role}</div>
        </div>

        <p className="text-sm text-slate-500 mb-6">
          You will be notified once your account has been approved. Please contact your administrator if you have any questions.
        </p>

        <button
          onClick={() => signOut(auth)}
          className="w-full bg-slate-700 hover:bg-slate-600 text-white font-medium py-2 px-4 rounded-lg transition-colors"
        >
          Sign Out
        </button>
      </motion.div>
    </div>
  );
};

const Dashboard = ({ user, userProfile }) => {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newDocTitle, setNewDocTitle] = useState('');
  const [newDocTarget, setNewDocTarget] = useState('');
  const [newDocDescription, setNewDocDescription] = useState('');
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [showFullPreview, setShowFullPreview] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [stats, setStats] = useState({ Pending: 0, Approved: 0, Rejected: 0 });
  const [pendingUsers, setPendingUsers] = useState([]);
  const [allUsers, setAllUsers] = useState([]);
  const [showUserManagement, setShowUserManagement] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [editForm, setEditForm] = useState({ role: '', level: '', approved: true });

  // Fetch pending users for admin
  useEffect(() => {
    if (!userProfile?.isAdmin) return;

    const q = query(
      collection(db, 'users'),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const users = snapshot.docs
        .map(doc => ({ id: doc.id, ...doc.data() }))
        .filter(u => u.approved === false);
      setPendingUsers(users);

      // Also get all users for management
      const all = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setAllUsers(all);
    });

    return () => unsubscribe();
  }, [userProfile]);

  useEffect(() => {
    const q = query(collection(db, 'documents'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const docs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setDocuments(docs);

      // Calculate stats
      const newStats = docs.reduce((acc, doc) => {
        acc[doc.status] = (acc[doc.status] || 0) + 1;
        return acc;
      }, { Pending: 0, Approved: 0, Rejected: 0 });
      setStats(newStats);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile && selectedFile.type === 'application/pdf' && selectedFile.size <= 5 * 1024 * 1024) { // 5MB limit
      setFile(selectedFile);
      setPreviewUrl(URL.createObjectURL(selectedFile));
    } else {
      alert('Please select a PDF file under 5MB.');
      setFile(null);
      setPreviewUrl(null);
    }
  };

  const handleAddDoc = async (e) => {
    e.preventDefault();
    if (!newDocTitle.trim()) return;

    setIsUploading(true);
    try {
      let fileUrl = null;
      let fileName = null;

      if (file) {
        const fileRef = ref(storage, `documents/${Date.now()}_${file.name}`);
        await uploadBytes(fileRef, file);
        fileUrl = await getDownloadURL(fileRef);
        fileName = file.name;
      }

      await addDoc(collection(db, 'documents'), {
        title: newDocTitle,
        target: newDocTarget,
        description: newDocDescription,
        status: 'Drafting Complete', // Initial status
        createdBy: user.email,
        createdAt: serverTimestamp(),
        fileUrl,
        fileName
      });
      setNewDocTitle('');
      setNewDocTarget('');
      setNewDocDescription('');
      setFile(null);
      setPreviewUrl(null);
      setShowAddModal(false);
    } catch (error) {
      console.error("Error adding document: ", error);
      alert("Failed to add document: " + error.message);
    } finally {
      setIsUploading(false);
    }
  };

  const updateStatus = async (id, newStatus) => {
    try {
      const docRef = doc(db, 'documents', id);
      const updateData = {
        status: newStatus,
        updatedAt: serverTimestamp()
      };

      // Track approval history
      updateData.lastActionBy = user.email;
      updateData.lastActionRole = userProfile?.role || 'Unknown';
      updateData.lastActionAt = new Date().toISOString();

      await updateDoc(docRef, updateData);
    } catch (error) {
      console.error("Error updating status: ", error);
    }
  };

  const handleDelete = async (id, fileName) => {
    if (!window.confirm('Are you sure you want to delete this document? This action cannot be undone.')) {
      return;
    }

    try {
      // Delete the file from Storage if it exists
      if (fileName) {
        const fileRef = ref(storage, `documents/${fileName}`);
        try {
          await deleteObject(fileRef);
        } catch (error) {
          console.warn("File not found in storage, continuing with document deletion");
        }
      }

      // Delete the document from Firestore
      await deleteDoc(doc(db, 'documents', id));
    } catch (error) {
      console.error("Error deleting document: ", error);
      alert("Failed to delete document: " + error.message);
    }
  };

  const handleApproveUser = async (userId) => {
    try {
      await setDoc(doc(db, 'users', userId), {
        approved: true,
        approvedBy: user.email,
        approvedAt: serverTimestamp()
      }, { merge: true });
    } catch (error) {
      console.error("Error approving user: ", error);
      alert("Failed to approve user: " + error.message);
    }
  };

  const handleRejectUser = async (userId, userEmail) => {
    if (!window.confirm(`Are you sure you want to reject and delete user: ${userEmail}?`)) {
      return;
    }

    try {
      // Delete user profile from Firestore
      await deleteDoc(doc(db, 'users', userId));

      // Note: Cannot delete from Authentication without Admin SDK
      // User will still be able to login but won't have a profile
      alert("User rejected. Note: User can still login but will need admin to re-approve.");
    } catch (error) {
      console.error("Error rejecting user: ", error);
      alert("Failed to reject user: " + error.message);
    }
  };

  const handleEditUser = (userData) => {
    setEditingUser(userData);
    setEditForm({
      role: userData.role,
      level: userData.level,
      approved: userData.approved !== false
    });
  };

  const handleUpdateUser = async () => {
    if (!editingUser) return;

    try {
      // Find the role data for the selected role
      const roleData = USER_ROLES.find(r => r.title === editForm.role);

      await setDoc(doc(db, 'users', editingUser.id), {
        role: editForm.role,
        level: roleData?.level || editForm.level,
        description: roleData?.description || editingUser.description,
        canApprove: roleData?.canApprove || false,
        approved: editForm.approved,
        updatedAt: serverTimestamp(),
        updatedBy: user.email
      }, { merge: true });

      setEditingUser(null);
    } catch (error) {
      console.error("Error updating user: ", error);
      alert("Failed to update user: " + error.message);
    }
  };

  return (
    <div className="min-h-screen pb-12">
      {/* Header */}
      <header className="glass-panel sticky top-4 mx-4 mb-8 z-10 px-6 py-4 flex justify-between items-center">
        <div className="flex items-center gap-2">
          <div className="p-2 bg-gradient-to-br from-cyan-500 to-purple-600 rounded-lg">
            <LayoutDashboard className="text-white w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-purple-400 flex items-center gap-2">
            <LayoutDashboard className="w-6 h-6" />
            Document Tracking System
          </h1>
        </div>
        <div className="flex items-center gap-4">
          {userProfile?.isAdmin && (
            <button
              onClick={() => setShowUserManagement(!showUserManagement)}
              className="relative p-2 hover:bg-white/10 rounded-full transition-colors text-slate-300 hover:text-white"
              title="User Management"
            >
              <Users className="w-5 h-5" />
              {pendingUsers.length > 0 && (
                <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                  {pendingUsers.length}
                </span>
              )}
            </button>
          )}
          <div className="text-right hidden sm:block">
            <div className="text-sm text-white font-medium">{userProfile?.role || 'User'}</div>
            <div className="text-xs text-cyan-400">{userProfile?.level || user.email}</div>
          </div>
          <button
            onClick={() => signOut(auth)}
            className="p-2 hover:bg-white/10 rounded-full transition-colors text-slate-300 hover:text-white"
            title="Sign Out"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </header>

      <main className="container mx-auto px-4">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          {['Pending', 'Approved', 'Rejected'].map((status) => (
            <motion.div
              key={status}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="glass-panel p-6 relative overflow-hidden group"
            >
              <div className={`absolute -right-4 -top-4 w-24 h-24 rounded-full opacity-10 group-hover:scale-110 transition-transform duration-500
                ${status === 'Pending' ? 'bg-yellow-500' : status === 'Approved' ? 'bg-green-500' : 'bg-red-500'}`}
              />
              <h3 className="text-slate-400 text-sm font-medium uppercase tracking-wider mb-1">{status}</h3>
              <div className="text-4xl font-bold text-white">{stats[status]}</div>
            </motion.div>
          ))}
        </div>

        {/* Action Bar */}
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold text-white">Documents</h2>
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-2 bg-cyan-600 hover:bg-cyan-500 text-white px-4 py-2 rounded-lg transition-colors shadow-lg shadow-cyan-500/20"
          >
            <Plus className="w-5 h-5" />
            <span className="hidden sm:inline">New Document</span>
          </button>
        </div>

        {/* Document List */}
        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-cyan-500" />
          </div>
        ) : (
          <div className="grid gap-4">
            <AnimatePresence>
              {documents.map((doc) => (
                <motion.div
                  key={doc.id}
                  layout
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="glass-panel p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 group hover:bg-white/5 transition-colors"
                >
                  <div className="flex items-start gap-3">
                    <div className="p-2 bg-slate-800 rounded-lg text-slate-400 group-hover:text-cyan-400 transition-colors">
                      <FileText className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-white text-lg">{doc.title}</h3>
                      {doc.target && (
                        <div className="text-sm text-purple-300 mt-1 flex items-center gap-1">
                          <span className="font-medium">Target:</span> {doc.target}
                        </div>
                      )}
                      {doc.description && (
                        <div className="text-sm text-slate-400 mt-1">{doc.description}</div>
                      )}
                      <div className="flex items-center gap-2 text-sm text-slate-400 mt-1">
                        <span>{doc.createdBy}</span>
                        <span>•</span>
                        <span>{doc.createdAt?.toDate().toLocaleDateString()}</span>
                      </div>
                      {doc.lastActionRole && (
                        <div className="text-xs text-cyan-400 mt-1 flex items-center gap-1">
                          <Shield className="w-3 h-3" />
                          Last action by {doc.lastActionRole}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-4 w-full sm:w-auto justify-between sm:justify-end">
                    <StatusBadge status={doc.status} />

                    <div className="flex gap-2">
                      {doc.fileUrl && (
                        <a
                          href={doc.fileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-2 hover:bg-cyan-500/20 text-slate-400 hover:text-cyan-400 rounded-lg transition-colors"
                          title="View PDF"
                        >
                          <Eye className="w-5 h-5" />
                        </a>
                      )}

                      {/* Dynamic Workflow Buttons */}
                      {WORKFLOW_STEPS[doc.status] &&
                        (WORKFLOW_STEPS[doc.status].allowedRole === userProfile?.role || userProfile?.isAdmin) && (
                          <>
                            <button
                              onClick={() => updateStatus(doc.id, WORKFLOW_STEPS[doc.status].nextStatus)}
                              className="px-3 py-1 bg-green-600/20 hover:bg-green-600/40 text-green-400 rounded-lg transition-colors text-sm flex items-center gap-1"
                              title={WORKFLOW_STEPS[doc.status].actionLabel}
                            >
                              <CheckCircle className="w-4 h-4" />
                              {WORKFLOW_STEPS[doc.status].actionLabel}
                            </button>
                            <button
                              onClick={() => updateStatus(doc.id, WORKFLOW_STEPS[doc.status].rejectStatus)}
                              className="p-2 hover:bg-red-500/20 text-slate-400 hover:text-red-400 rounded-lg transition-colors"
                              title="Return/Reject"
                            >
                              <XCircle className="w-5 h-5" />
                            </button>
                          </>
                        )}

                      {/* Delete Button - For creator (Drafting Complete) or Admin (any time) */}
                      {((doc.createdBy === user.email && doc.status === 'Drafting Complete') || userProfile?.isAdmin) && (
                        <button
                          onClick={() => handleDelete(doc.id, doc.fileName)}
                          className="p-2 hover:bg-red-500/20 text-slate-400 hover:text-red-400 rounded-lg transition-colors"
                          title={userProfile?.isAdmin ? "Delete Document (Admin)" : "Delete Document"}
                        >
                          <Trash2 className="w-5 h-5" />
                        </button>
                      )}
                    </div>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
            {documents.length === 0 && (
              <div className="text-center py-12 text-slate-500">
                No documents found. Create one to get started.
              </div>
            )}
          </div>
        )}
      </main>

      {/* Add Document Modal */}
      <AnimatePresence>
        {showAddModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="glass-panel w-full max-w-md p-6"
            >
              <h2 className="text-xl font-bold mb-4 text-white">New Document</h2>
              <form onSubmit={handleAddDoc}>
                <input
                  type="text"
                  value={newDocTitle}
                  onChange={(e) => setNewDocTitle(e.target.value)}
                  placeholder="Document Title"
                  className="w-full bg-slate-800/50 border border-slate-700 rounded-lg px-4 py-2 mb-4 focus:outline-none focus:border-cyan-500 text-white"
                  autoFocus
                  required
                />

                <input
                  type="text"
                  value={newDocTarget}
                  onChange={(e) => setNewDocTarget(e.target.value)}
                  placeholder="Target (e.g., Council of Ministers)"
                  className="w-full bg-slate-800/50 border border-slate-700 rounded-lg px-4 py-2 mb-4 focus:outline-none focus:border-cyan-500 text-white"
                />

                <textarea
                  value={newDocDescription}
                  onChange={(e) => setNewDocDescription(e.target.value)}
                  placeholder="Description"
                  rows="3"
                  className="w-full bg-slate-800/50 border border-slate-700 rounded-lg px-4 py-2 mb-4 focus:outline-none focus:border-cyan-500 text-white resize-none"
                />

                <div className="mb-4">
                  <label className="block text-sm font-medium text-slate-300 mb-2">
                    Upload PDF
                  </label>
                  <div className="flex items-center justify-center w-full">
                    <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-slate-700 border-dashed rounded-lg cursor-pointer hover:bg-slate-800/50 transition-colors">
                      <div className="flex flex-col items-center justify-center pt-5 pb-6">
                        <Upload className="w-8 h-8 mb-2 text-slate-400" />
                        <p className="text-sm text-slate-400">
                          <span className="font-semibold">Click to upload</span> or drag and drop
                        </p>
                        <p className="text-xs text-slate-500">PDF (MAX. 5MB)</p>
                      </div>
                      <input
                        type="file"
                        className="hidden"
                        accept="application/pdf"
                        onChange={handleFileChange}
                      />
                    </label>
                  </div>
                  {file && (
                    <div className="mt-2 text-sm text-cyan-400 flex items-center gap-2">
                      <FileText className="w-4 h-4" />
                      {file.name}
                    </div>
                  )}
                </div>

                {previewUrl && (
                  <div className="mb-4">
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-sm text-slate-400">Preview</span>
                      <button
                        type="button"
                        onClick={() => setShowFullPreview(true)}
                        className="text-cyan-400 hover:text-cyan-300 text-xs flex items-center gap-1 transition-colors"
                      >
                        <Maximize2 className="w-3 h-3" />
                        Full Screen
                      </button>
                    </div>
                    <div className="h-48 bg-slate-800 rounded-lg overflow-hidden border border-slate-700 relative">
                      <iframe
                        src={previewUrl}
                        className="w-full h-full"
                        title="PDF Preview"
                      />
                    </div>
                  </div>
                )}

                <div className="flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setShowAddModal(false);
                      setNewDocTitle('');
                      setNewDocTarget('');
                      setNewDocDescription('');
                      setFile(null);
                      setPreviewUrl(null);
                    }}
                    className="px-4 py-2 text-slate-300 hover:text-white transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isUploading}
                    className="bg-cyan-600 hover:bg-cyan-500 text-white px-4 py-2 rounded-lg transition-colors flex items-center gap-2"
                  >
                    {isUploading && <Loader2 className="w-4 h-4 animate-spin" />}
                    {isUploading ? 'Uploading...' : 'Create'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* User Management Modal */}
      <AnimatePresence>
        {showUserManagement && userProfile?.isAdmin && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50"
            onClick={() => setShowUserManagement(false)}
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              onClick={(e) => e.stopPropagation()}
              className="glass-panel p-6 w-full max-w-4xl max-h-[80vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-bold text-white flex items-center gap-2">
                  <Users className="w-6 h-6" />
                  User Management
                  {pendingUsers.length > 0 && (
                    <span className="bg-red-500 text-white text-sm px-2 py-1 rounded-full">
                      {pendingUsers.length} pending
                    </span>
                  )}
                </h2>
                <button
                  onClick={() => setShowUserManagement(false)}
                  className="text-slate-400 hover:text-white transition-colors"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              {pendingUsers.length === 0 ? (
                <div className="text-center py-12 text-slate-400">
                  <UserCheck className="w-16 h-16 mx-auto mb-4 opacity-50" />
                  <p>No pending user approvals</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {pendingUsers.map((pendingUser) => (
                    <motion.div
                      key={pendingUser.id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      className="bg-slate-800/50 rounded-lg p-4 border border-slate-700"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1">
                          <div className="text-white font-medium mb-1">{pendingUser.email}</div>
                          <div className="text-sm text-cyan-400">Role: {pendingUser.role}</div>
                          <div className="text-xs text-slate-400 mt-1">Level: {pendingUser.level}</div>
                          <div className="text-xs text-slate-500 mt-2">
                            Signed up: {pendingUser.createdAt?.toDate().toLocaleString()}
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleApproveUser(pendingUser.id)}
                            className="px-3 py-2 bg-green-600/20 hover:bg-green-600/40 text-green-400 rounded-lg transition-colors flex items-center gap-1 text-sm"
                            title="Approve User"
                          >
                            <UserCheck className="w-4 h-4" />
                            Approve
                          </button>
                          <button
                            onClick={() => handleRejectUser(pendingUser.id, pendingUser.email)}
                            className="p-2 hover:bg-red-500/20 text-slate-400 hover:text-red-400 rounded-lg transition-colors"
                            title="Reject User"
                          >
                            <UserX className="w-5 h-5" />
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Full Screen PDF Preview Modal */}
      <AnimatePresence>
        {showFullPreview && previewUrl && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 backdrop-blur-sm p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full h-full max-w-6xl flex flex-col"
            >
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-white font-bold text-lg flex items-center gap-2">
                  <FileText className="w-5 h-5 text-cyan-400" />
                  {file?.name || 'Document Preview'}
                </h3>
                <button
                  onClick={() => setShowFullPreview(false)}
                  className="p-2 bg-slate-800 hover:bg-slate-700 text-white rounded-full transition-colors"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>
              <div className="flex-1 bg-slate-800 rounded-xl overflow-hidden border border-slate-700">
                <iframe
                  src={previewUrl}
                  className="w-full h-full"
                  title="Full Screen Preview"
                />
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

// --- Main App Component ---

const App = () => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [userProfile, setUserProfile] = useState(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);

      if (currentUser) {
        // Fetch user profile
        const docRef = doc(db, "users", currentUser.uid);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          let profile = docSnap.data();

          // Check if user is admin by email (override stored profile if needed)
          if (isAdminEmail(currentUser.email)) {
            profile = {
              ...profile,
              role: "Admin",
              level: "System Administrator",
              isAdmin: true,
              canApprove: true,
              approved: true
            };

            // Update Firestore if admin status changed
            if (!docSnap.data().isAdmin) {
              await setDoc(docRef, profile, { merge: true });
            }
          }

          setUserProfile(profile);
        } else if (isAdminEmail(currentUser.email)) {
          // Create admin profile if it doesn't exist
          const adminProfile = {
            email: currentUser.email,
            role: "Admin",
            level: "System Administrator",
            description: "Full system access - can manage all documents and override workflow.",
            canApprove: true,
            isAdmin: true,
            approved: true,
            createdAt: serverTimestamp()
          };
          await setDoc(docRef, adminProfile);
          setUserProfile(adminProfile);
        }
      } else {
        setUserProfile(null);
      }

      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="w-8 h-8 animate-spin text-cyan-400" />
      </div>
    );
  }

  if (!user) {
    return <AuthForm />;
  }

  // Check if user is approved
  if (userProfile && userProfile.approved === false) {
    return <PendingApproval user={user} userProfile={userProfile} />;
  }

  return (
    <>
      <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-purple-600/20 blur-[100px] antigravity-float" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] rounded-full bg-cyan-600/20 blur-[100px] antigravity-float" style={{ animationDelay: '-3s' }} />
      </div>

      <Dashboard user={user} userProfile={userProfile} />
    </>
  );
}

export default App;
