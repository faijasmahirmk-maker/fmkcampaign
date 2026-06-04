// --- Constants & Database Init ---
const DB_KEY = 'yk_club_members';

// Paste your deployed Google Apps Script Web App URL here to sync registrations in real-time on all devices!
const GOOGLE_SHEET_URL = '';

let cachedMembers = JSON.parse(localStorage.getItem(DB_KEY)) || [];

function getMembers() {
  return cachedMembers;
}

function saveMembers(members) {
  cachedMembers = members;
  localStorage.setItem(DB_KEY, JSON.stringify(members));
  updateMetrics();
  renderAdminTable();
}

// --- DOM Elements ---
const fullNameInput = document.getElementById('fullName');
const mobileNumberInput = document.getElementById('mobileNumber');
const bloodGroupInput = document.getElementById('bloodGroup');
const submitBtn = document.getElementById('submitBtn');
const downloadBtn = document.getElementById('downloadBtn');

const previewName = document.getElementById('previewName');
const previewPhone = document.getElementById('previewPhone');
const previewBlood = document.getElementById('previewBlood');
const previewValidity = document.getElementById('previewValidity');
const memberCardPreview = document.getElementById('memberCardPreview');
const cardTiltWrapper = document.getElementById('cardTiltWrapper');

const adminPanel = document.getElementById('adminPanel');
const adminTableBody = document.getElementById('adminTableBody');
const adminSearch = document.getElementById('adminSearch');

// Metrics
const metricTotal = document.getElementById('metricTotal');
const metricOPlus = document.getElementById('metricOPlus');
const metricToday = document.getElementById('metricToday');

// Active Registration State
let lastRegisteredUser = null;

// --- 3D Parallax Card Tilt Effect ---
if (cardTiltWrapper && memberCardPreview) {
  cardTiltWrapper.addEventListener('mousemove', (e) => {
    const rect = cardTiltWrapper.getBoundingClientRect();
    const x = e.clientX - rect.left; // x position within the element
    const y = e.clientY - rect.top;  // y position within the element
    
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;
    
    // Calculate rotation angles (max 15 degrees)
    const rotateX = ((centerY - y) / centerY) * 12;
    const rotateY = ((x - centerX) / centerX) * 12;
    
    memberCardPreview.style.transform = `rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale(1.03)`;
  });

  cardTiltWrapper.addEventListener('mouseleave', () => {
    memberCardPreview.style.transform = 'rotateX(0deg) rotateY(0deg) scale(1)';
  });
}

// --- Realtime Preview Sync & Form Validation ---
function updateCardPreview() {
  const nameValue = fullNameInput.value.trim();
  const phoneValue = mobileNumberInput.value.trim();
  const bloodValue = bloodGroupInput.value;

  // Live update preview text
  previewName.textContent = nameValue || 'Full Name';
  previewPhone.textContent = phoneValue || 'Mobile Number';
  previewBlood.textContent = bloodValue ? `${bloodValue} +ve` : 'Blood Group';

  // Toggle download button based on whether all fields are filled
  if (nameValue && phoneValue && bloodValue) {
    downloadBtn.removeAttribute('disabled');
  } else {
    downloadBtn.setAttribute('disabled', 'true');
  }
}

// --- Toast Notification System ---
function showToast(message, type = 'success') {
  const container = document.getElementById('toastContainer');
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  
  let icon = 'fa-circle-check';
  if (type === 'danger') icon = 'fa-triangle-exclamation';
  if (type === 'info') icon = 'fa-circle-info';
  
  toast.innerHTML = `
    <i class="fa-solid ${icon}"></i>
    <span>${message}</span>
  `;
  
  container.appendChild(toast);
  
  // Slide out after 3.5 seconds
  setTimeout(() => {
    toast.classList.add('toast-exit');
    toast.addEventListener('animationend', () => {
      toast.remove();
    });
  }, 3500);
}

// --- Database Cloud Sync Operations ---
async function syncWithCloud() {
  if (GOOGLE_SHEET_URL) {
    try {
      console.log("Syncing database with Google Sheets...");
      const response = await fetch(GOOGLE_SHEET_URL);
      const data = await response.json();
      if (Array.isArray(data)) {
        cachedMembers = data;
        localStorage.setItem(DB_KEY, JSON.stringify(data));
        updateMetrics();
        renderAdminTable();
        console.log("Database synced successfully. Total members:", data.length);
      }
    } catch (e) {
      console.error("Cloud sync failed. Operating in offline mode.", e);
    }
  }
}

async function saveMemberToCloud(member) {
  if (GOOGLE_SHEET_URL) {
    try {
      await fetch(GOOGLE_SHEET_URL, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(member)
      });
      console.log("Member saved to Google Sheets successfully.");
    } catch (e) {
      console.error("Failed to save member to Google Sheets.", e);
    }
  }
}

function updateMetrics() {
  const members = getMembers();
  metricTotal.textContent = members.length;
  
  // Count O+ members
  const oPlusCount = members.filter(m => m.bloodGroup === 'O+').length;
  metricOPlus.textContent = oPlusCount;
  
  // Count registered today
  const todayStr = new Date().toDateString();
  const todayCount = members.filter(m => new Date(m.regDate).toDateString() === todayStr).length;
  metricToday.textContent = todayCount;
}

// --- Canvas-based High-Resolution Card Generation ---
/**
 * Renders a membership card onto a 1200x700 high-res canvas and returns the canvas object
 */
function drawCardCanvas(member) {
  return new Promise((resolve, reject) => {
    const logoImg = new Image();
    logoImg.src = LOGO_BASE64;
    logoImg.onload = () => {
      const canvas = document.getElementById('cardGeneratorCanvas');
      canvas.width = 1200;
      canvas.height = 700;
      const ctx = canvas.getContext('2d');
      
      // Ensure smooth rendering
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      // 1. Draw Rounded Card Border Clip
      ctx.save();
      const radius = 35;
      ctx.beginPath();
      ctx.moveTo(radius, 0);
      ctx.lineTo(1200 - radius, 0);
      ctx.quadraticCurveTo(1200, 0, 1200, radius);
      ctx.lineTo(1200, 700 - radius);
      ctx.quadraticCurveTo(1200, 700, 1200 - radius, 700);
      ctx.lineTo(radius, 700);
      ctx.quadraticCurveTo(0, 700, 0, 700 - radius);
      ctx.lineTo(0, radius);
      ctx.quadraticCurveTo(0, 0, radius, 0);
      ctx.closePath();
      ctx.clip();

      // 2. Draw Gold Gradient Background on Left
      const goldGradient = ctx.createLinearGradient(0, 0, 1000, 600);
      goldGradient.addColorStop(0, '#ffe699');
      goldGradient.addColorStop(0.35, '#dfb753');
      goldGradient.addColorStop(0.7, '#b48a30');
      goldGradient.addColorStop(1, '#fdf1c7');
      
      ctx.fillStyle = goldGradient;
      ctx.fillRect(0, 0, 1200, 600);

      // 3. Draw Dark Side with Curve
      ctx.beginPath();
      ctx.moveTo(1200, 0);
      ctx.lineTo(820, 0);
      ctx.bezierCurveTo(735, 180, 845, 420, 765, 600);
      ctx.lineTo(1200, 600);
      ctx.closePath();
      
      const darkGradient = ctx.createLinearGradient(800, 0, 1200, 600);
      darkGradient.addColorStop(0, '#2d2d2d');
      darkGradient.addColorStop(1, '#111111');
      ctx.fillStyle = darkGradient;
      ctx.fill();

      // Apply brushed metal pattern onto the dark side
      ctx.save();
      ctx.clip(); // Clip to the dark side path
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.015)';
      ctx.lineWidth = 1;
      for (let i = -600; i < 1200; i += 4) {
        ctx.beginPath();
        ctx.moveTo(700 + i, 0);
        ctx.lineTo(700 + i + 600, 600);
        ctx.stroke();
      }
      ctx.restore();

      // 4. Draw Bottom Charcoal Strip
      const bottomGradient = ctx.createLinearGradient(0, 600, 0, 700);
      bottomGradient.addColorStop(0, '#1c1c1c');
      bottomGradient.addColorStop(1, '#080808');
      ctx.fillStyle = bottomGradient;
      ctx.fillRect(0, 600, 1200, 100);

      // Draw Gold separator line on top of bottom strip
      ctx.strokeStyle = '#b48a30';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(0, 600);
      ctx.lineTo(1200, 600);
      ctx.stroke();

      // 5. Draw Left Side Text (Club Name)
      ctx.fillStyle = '#0a0a0a';
      ctx.font = "800 45px 'Outfit', sans-serif";
      ctx.fillText("YOUTH ARTS &", 75, 95);
      ctx.font = "800 48px 'Outfit', sans-serif";
      ctx.fillText("SPORTS CLUB", 75, 150);
      ctx.font = "800 52px 'Outfit', sans-serif";
      ctx.fillText("KULAPPARAMBA", 75, 208);

      // 6. Draw Fields and Details Table
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 2.5;

      // Vertical Divider Line
      ctx.beginPath();
      ctx.moveTo(215, 280);
      ctx.lineTo(215, 545);
      ctx.stroke();

      // Horizontal Lines for Fields
      const fieldLinesY = [315, 390, 465, 540];
      fieldLinesY.forEach(y => {
        ctx.beginPath();
        ctx.moveTo(215, y);
        ctx.lineTo(685, y);
        ctx.stroke();
      });

      // Draw Labels
      ctx.fillStyle = '#1c1c1c';
      ctx.font = "700 28px 'Outfit', sans-serif";
      ctx.fillText("Name:", 75, 308);
      ctx.fillText("Phone:", 75, 383);
      ctx.fillText("Blood:", 75, 458);
      ctx.fillText("Validity:", 75, 533);

      // Draw Values
      ctx.fillStyle = '#050505';
      ctx.font = "700 30px 'Outfit', sans-serif";
      ctx.fillText(member.name, 235, 308);
      ctx.fillText(member.phone, 235, 383);
      ctx.fillText(`${member.bloodGroup} +ve`, 235, 458);
      ctx.font = "700 23px 'Outfit', sans-serif";
      ctx.fillText("01/01/2026 TO 31/12/2026", 235, 533);

      // 7. Draw Shield Logo on the Right (X Center = 1000, Y Center = 220)
      ctx.drawImage(logoImg, 890, 85, 220, 220);

      // Membership Card Text Below Shield
      ctx.fillStyle = goldGradient;
      ctx.font = "800 24px 'Outfit', sans-serif";
      ctx.letterSpacing = "5px";
      ctx.textAlign = 'center';
      ctx.fillText("MEMBERSHIP CARD", 1000, 360);
      ctx.letterSpacing = "0px"; // Reset letter spacing

      // 8. Draw Malayalam Text at the Bottom
      ctx.fillStyle = '#dfb753';
      // Fall back gracefully if Malayalam font loads slow
      ctx.font = "700 36px 'Gayathri', 'Manjari', 'Noto Sans Malayalam', sans-serif";
      ctx.fillText("യൂത്ത് കുളപ്പറമ്പ് ആർട്സ് & സ്പോർട്സ് ക്ലബ്", 600, 642);

      // Draw Registration Details Subtext
      ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.font = "400 18px 'Outfit', sans-serif";
      ctx.fillText("(Reg.No : MPM/CA/282/2024 Dated - 05 JUNE 2024)", 600, 680);

      ctx.restore();
      resolve(canvas);
    };
    logoImg.onerror = (err) => {
      console.error("Failed to load logo.png", err);
      reject(err);
    };
  });
}

// --- Action: Form Submission (Registration) ---
async function handleRegistration(event) {
  event.preventDefault();

  const name = fullNameInput.value.trim();
  const phone = mobileNumberInput.value.trim();
  const bloodGroup = bloodGroupInput.value;

  if (!name || !phone || !bloodGroup) {
    showToast('Please fill in all the details correctly!', 'danger');
    return;
  }

  // Double Check Pattern for Phone
  const phonePattern = /^[6-9][0-9]{9}$/;
  if (!phonePattern.test(phone)) {
    showToast('Please enter a valid 10-digit mobile number.', 'danger');
    return;
  }

  const members = getMembers();
  
  // Check if member already registered (by phone number)
  const exists = members.some(m => m.phone === phone);
  if (exists) {
    showToast('A member with this mobile number is already registered!', 'danger');
    return;
  }

  // Create new member object
  const newMember = {
    id: `YK-2026-${String(members.length + 1).padStart(4, '0')}`,
    name: name,
    phone: phone,
    bloodGroup: bloodGroup,
    regDate: new Date().toISOString()
  };

  // Add to database
  members.push(newMember);
  saveMembers(members);
  saveMemberToCloud(newMember);

  // Set as last registered in session to enable the download button
  lastRegisteredUser = newMember;
  updateCardPreview();

  showToast('Registration Successful! Generating your membership card...');

  // Automatically trigger canvas generation and download
  try {
    const canvas = await drawCardCanvas(newMember);
    const dataUrl = canvas.toDataURL('image/png');
    
    const downloadLink = document.createElement('a');
    downloadLink.download = `membership_card_${name.replace(/\s+/g, '_')}.png`;
    downloadLink.href = dataUrl;
    document.body.appendChild(downloadLink);
    downloadLink.click();
    document.body.removeChild(downloadLink);
    
    showToast('Card downloaded successfully!', 'success');
  } catch (error) {
    console.error('Card rendering error:', error);
    showToast('Failed to download card automatically. Try clicking the download button.', 'danger');
  }

  // Reset form but keep last session user active for download re-trigger if needed
  fullNameInput.value = '';
  mobileNumberInput.value = '';
  bloodGroupInput.value = '';
}

function downloadPreviewCard() {
  const form = document.getElementById('registrationForm');
  if (form && form.reportValidity()) {
    if (typeof form.requestSubmit === 'function') {
      form.requestSubmit();
    } else {
      form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    }
  }
}

// --- Admin Authentication & Dashboard Toggle ---
const PASSCODE_KEY = 'yk_admin_passcode';
const DEFAULT_PASSCODE = 'admin123';
const getPasscode = () => localStorage.getItem(PASSCODE_KEY) || DEFAULT_PASSCODE;
let isAdminUnlocked = false;

function toggleAdminPanel() {
  if (adminPanel.style.display === 'block') {
    adminPanel.style.display = 'none';
  } else {
    if (!isAdminUnlocked) {
      openPasscodeModal();
    } else {
      showAdminPanel();
    }
  }
}

function showAdminPanel() {
  adminPanel.style.display = 'block';
  adminPanel.scrollIntoView({ behavior: 'smooth' });
  renderAdminTable();
}

function openPasscodeModal() {
  document.getElementById('adminPasscode').value = '';
  document.getElementById('passcodeModal').style.display = 'flex';
  
  // Reset eye visibility state
  document.getElementById('adminPasscode').type = 'password';
  document.getElementById('passcodeEye').className = 'fa-solid fa-eye';
  
  setTimeout(() => {
    document.getElementById('adminPasscode').focus();
  }, 100);
}

function closePasscodeModal() {
  document.getElementById('passcodeModal').style.display = 'none';
}

function togglePasscodeVisibility() {
  const passcodeField = document.getElementById('adminPasscode');
  const eyeIcon = document.getElementById('passcodeEye');
  if (passcodeField.type === 'password') {
    passcodeField.type = 'text';
    eyeIcon.className = 'fa-solid fa-eye-slash';
  } else {
    passcodeField.type = 'password';
    eyeIcon.className = 'fa-solid fa-eye';
  }
}

function submitPasscode(event) {
  event.preventDefault();
  const enteredPasscode = document.getElementById('adminPasscode').value;
  const actualPasscode = getPasscode();
  
  if (enteredPasscode === actualPasscode) {
    isAdminUnlocked = true;
    closePasscodeModal();
    showAdminPanel();
    showToast('Admin Dashboard unlocked!', 'success');
  } else {
    showToast('Incorrect passcode. Access denied.', 'danger');
    document.getElementById('adminPasscode').value = '';
    document.getElementById('adminPasscode').focus();
  }
}

function promptChangePasscode() {
  const current = prompt('Enter your current admin passcode:');
  if (current === null) return; // User cancelled
  
  const actual = getPasscode();
  if (current !== actual) {
    showToast('Incorrect current passcode!', 'danger');
    return;
  }
  
  const newPass = prompt('Enter a new passcode (at least 4 characters):');
  if (newPass === null) return;
  
  if (newPass.trim().length < 4) {
    showToast('New passcode must be at least 4 characters long.', 'danger');
    return;
  }
  
  localStorage.setItem(PASSCODE_KEY, newPass.trim());
  showToast('Admin passcode changed successfully!', 'success');
}


// --- Render Admin Table & Data ---
function renderAdminTable() {
  const members = getMembers();
  const searchTerm = adminSearch.value.toLowerCase().trim();
  
  // Filter members based on search
  const filtered = members.filter(m => 
    m.name.toLowerCase().includes(searchTerm) || 
    m.phone.includes(searchTerm) || 
    m.bloodGroup.toLowerCase().includes(searchTerm)
  );

  adminTableBody.innerHTML = '';

  if (filtered.length === 0) {
    adminTableBody.innerHTML = `
      <tr>
        <td colspan="6" class="empty-state">
          ${searchTerm ? 'No search results match your criteria.' : 'No members registered yet. Fill out the form above to add a member!'}
        </td>
      </tr>
    `;
    return;
  }

  filtered.forEach((member, index) => {
    const row = document.createElement('tr');
    
    // Format Date
    const d = new Date(member.regDate);
    const formattedDate = `${d.getDate().toString().padStart(2, '0')}/${(d.getMonth() + 1).toString().padStart(2, '0')}/${d.getFullYear()}`;
    
    row.innerHTML = `
      <td>${member.id}</td>
      <td style="font-weight: 600;">${member.name}</td>
      <td>${member.phone}</td>
      <td><span class="badge" style="border-color: rgba(239, 68, 68, 0.2); color: #ef4444; background: rgba(239, 68, 68, 0.05);">${member.bloodGroup} +ve</span></td>
      <td>${formattedDate}</td>
      <td>
        <div class="row-actions">
          <button class="btn btn-gold btn-table" onclick="downloadMemberCard('${member.phone}')">
            <i class="fa-solid fa-download"></i> Card
          </button>
          <button class="btn btn-danger btn-table" onclick="deleteMember('${member.phone}')">
            <i class="fa-solid fa-trash-can"></i> Delete
          </button>
        </div>
      </td>
    `;
    adminTableBody.appendChild(row);
  });
}

// --- Action: Download Specific Member Card ---
async function downloadMemberCard(phone) {
  const members = getMembers();
  const member = members.find(m => m.phone === phone);
  
  if (!member) {
    showToast('Member not found!', 'danger');
    return;
  }

  showToast(`Generating card for ${member.name}...`);
  try {
    const canvas = await drawCardCanvas(member);
    const dataUrl = canvas.toDataURL('image/png');
    
    const downloadLink = document.createElement('a');
    downloadLink.download = `membership_card_${member.name.replace(/\s+/g, '_')}.png`;
    downloadLink.href = dataUrl;
    document.body.appendChild(downloadLink);
    downloadLink.click();
    document.body.removeChild(downloadLink);
  } catch (error) {
    console.error(error);
    showToast('Failed to download card.', 'danger');
  }
}

// --- Action: Delete Member ---
function deleteMember(phone) {
  let members = getMembers();
  const member = members.find(m => m.phone === phone);
  
  if (!member) return;

  if (confirm(`Are you sure you want to delete ${member.name} from the database?`)) {
    members = members.filter(m => m.phone !== phone);
    saveMembers(members);
    showToast(`Deleted ${member.name} successfully.`, 'info');
    
    // Clear last session user if they were deleted
    if (lastRegisteredUser && lastRegisteredUser.phone === phone) {
      lastRegisteredUser = null;
      updateCardPreview();
    }
  }
}

// --- Action: Clear All Data ---
function confirmClearDatabase() {
  const members = getMembers();
  if (members.length === 0) {
    showToast('The database is already empty.', 'info');
    return;
  }

  if (confirm('WARNING: Are you sure you want to clear the ENTIRE database? This will permanently delete all registered members and cannot be undone!')) {
    saveMembers([]);
    lastRegisteredUser = null;
    updateCardPreview();
    showToast('All registered members have been deleted.', 'danger');
  }
}

// --- Action: Export to CSV ---
function exportCSV() {
  const members = getMembers();
  if (members.length === 0) {
    showToast('No member details to export!', 'danger');
    return;
  }

  let csvContent = 'data:text/csv;charset=utf-8,';
  
  // Headers
  csvContent += 'Member ID,Full Name,Mobile Number,Blood Group,Registration Date\n';
  
  // Rows
  members.forEach(m => {
    const cleanName = m.name.replace(/"/g, '""'); // Escape double quotes
    const formattedDate = new Date(m.regDate).toLocaleString();
    csvContent += `"${m.id}","${cleanName}","${m.phone}","${m.bloodGroup} +ve","${formattedDate}"\n`;
  });

  const encodedUri = encodeURI(csvContent);
  const link = document.createElement('a');
  link.setAttribute('href', encodedUri);
  link.setAttribute('download', `members_list_${new Date().toISOString().split('T')[0]}.csv`);
  document.body.appendChild(link);
  
  link.click();
  document.body.removeChild(link);
  
  showToast('Member details exported to CSV successfully!');
}

// --- Initialization ---
// Make sure Google fonts are loaded before any auto canvas rendering
document.fonts.ready.then(() => {
  console.log("Web fonts loaded successfully.");
});

// Update dashboard numbers on initial load
updateMetrics();

// Sync database with the cloud if configured
syncWithCloud();

// Set the logo image source to the offline Base64 asset
const logoPreview = document.getElementById('logoPreviewImg');
if (logoPreview && typeof LOGO_BASE64 !== 'undefined') {
  logoPreview.src = LOGO_BASE64;
}
