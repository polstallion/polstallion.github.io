// =============================
//  FRONTEND LOGIC (Full v3 — Fixed User Totals + Downline/Referral Fix)
// =============================

// Requires: CONTRACT_ADDRESS and CONTRACT_ABI defined globally (e.g. in abi.js)

let web3;
let contract;
let userAccount;

// =============================
// DOM ELEMENTS
// =============================
const connectBtn = document.getElementById("connectBtn");
const walletShort = document.getElementById("walletShort");
const balanceEl = document.getElementById("balance");
const contractBalanceEl = document.getElementById("contractBalance");
const stakeBtn = document.getElementById("stakeBtn");
const withdrawBtn = document.getElementById("withdrawBtn");
const stakeAmount = document.getElementById("stakeAmount");
const refLink = document.getElementById("refLink");
const copyRef = document.getElementById("copyRef");
const withdrawableEl = document.getElementById("withdrawable");
const totalStakedEl = document.getElementById("totalStaked");
const totalWithdrawnEl = document.getElementById("totalWithdrawn");
const totalDepositsEl = document.getElementById("totalDeposits");
const totalStakedContractEl = document.getElementById("totalStakedContract");
const totalRefBonusContractEl = document.getElementById("totalRefBonusContract");
const totalUsersContractEl = document.getElementById("totalUsersContract");

// =============================
// HELPER: SAFE TEXT SET
// =============================
function setText(el, text) {
  if (!el) return;
  el.innerText = text;
}

// =============================
// HELPER: GAS BUFFER (BigInt SAFE)
// =============================
function addGasBuffer(gas) {
  const g = BigInt(gas);
  return (g * 13n / 10n).toString(); // +30%
}

// =============================
// HELPER: EIP-1559 GAS (Polygon Safe)
// =============================
async function getEIP1559Gas(web3) {
  const block = await web3.eth.getBlock("pending");

  const baseFee = BigInt(block.baseFeePerGas);
  const priorityFee = BigInt(web3.utils.toWei("32.5", "gwei"));

  const maxFee = baseFee * 2n + priorityFee;

  return {
    maxFeePerGas: maxFee.toString(),
    maxPriorityFeePerGas: priorityFee.toString()
  };
}

// =============================
// CONNECT WALLET
// =============================
if (connectBtn) {
  connectBtn.addEventListener("click", async () => {
    if (!window.ethereum) return alert("Please install MetaMask!");

    try {
      web3 = new Web3(window.ethereum);
      await window.ethereum.request({ method: "eth_requestAccounts" });
      const accounts = await web3.eth.getAccounts();
      userAccount = accounts[0];

      if (!CONTRACT_ABI || !CONTRACT_ADDRESS) {
        alert("Contract configuration missing!");
        return;
      }

      contract = new web3.eth.Contract(CONTRACT_ABI, CONTRACT_ADDRESS);
      connectBtn.style.display = "none";
      setText(walletShort, `${userAccount.slice(0, 6)}...${userAccount.slice(-4)}`);
      await updateUI();

      window.ethereum.on("accountsChanged", async (acc) => {
        userAccount = acc[0];
        setText(walletShort, `${userAccount.slice(0, 6)}...${userAccount.slice(-4)}`);
        await updateUI();
      });
    } catch (err) {
      console.error(err);
      alert("Failed to connect wallet.");
    }
  });
}

// =============================
// STAKE / INVEST (FINAL FIXED)
// =============================
if (stakeBtn) {
  stakeBtn.addEventListener("click", async () => {
    if (!contract || !userAccount) return alert("Connect your wallet first.");

    const amount = parseFloat(stakeAmount.value);
    if (isNaN(amount) || amount <= 0) return alert("Enter a valid amount (≥ 1 POL).");

    let ref = new URLSearchParams(window.location.search).get("ref");
    if (!ref || !web3.utils.isAddress(ref)) {
      ref = "0x3157Ba699A92513dd592d4fCD5f7021555D123D0";
    }

    const valueWei = web3.utils.toWei(amount.toString(), "ether");

    try {
      const gasEstimate = await contract.methods.invest(ref).estimateGas({
        from: userAccount,
        value: valueWei
      });

      const gasParams = await getEIP1559Gas(web3);

      await contract.methods.invest(ref).send({
        from: userAccount,
        value: valueWei,
        gas: addGasBuffer(gasEstimate),
        ...gasParams
      });

      alert("Stake successful!");
      await updateUI();
    } catch (err) {
      console.error(err);
      alert("Stake failed: " + (err.message || err));
    }
  });
}

// =============================
// WITHDRAW (FINAL FIXED)
// =============================
if (withdrawBtn) {
  withdrawBtn.addEventListener("click", async () => {
    if (!contract || !userAccount) return alert("Connect your wallet first.");

    try {
      const gasEstimate = await contract.methods.withdraw().estimateGas({
        from: userAccount
      });

      const gasParams = await getEIP1559Gas(web3);

      await contract.methods.withdraw().send({
        from: userAccount,
        gas: addGasBuffer(gasEstimate),
        ...gasParams
      });

      alert("Withdraw successful!");
      await updateUI();
    } catch (err) {
      console.error(err);
      alert("Withdraw failed: " + (err.message || err));
    }
  });
}

// =============================
// COPY REFERRAL LINK
// =============================
if (copyRef) {
  copyRef.addEventListener("click", async () => {
    if (!refLink) return;
    await navigator.clipboard.writeText(refLink.value);
    alert("Referral link copied!");
  });
}

// =============================
// UPDATE DASHBOARD
// =============================
async function updateUI() {
  if (!web3 || !contract || !userAccount) return;

  try {
    const formatNumber = (num) =>
      Number(num).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    const bal = await web3.eth.getBalance(userAccount);
    setText(balanceEl, `${formatNumber(web3.utils.fromWei(bal, "ether"))} POL`);

    const contractBal = await contract.methods.msgvalue().call();
    setText(contractBalanceEl, `${formatNumber(web3.utils.fromWei(contractBal, "ether"))} POL`);

    const withdrawable = await contract.methods.getUserAvailable(userAccount).call();
    setText(withdrawableEl, `${formatNumber(web3.utils.fromWei(withdrawable, "ether"))} POL`);

    const totalStaked = await contract.methods.totalStaked().call();
    setText(totalStakedEl, `${formatNumber(web3.utils.fromWei(totalStaked, "ether"))} POL`);

    const totalDeposits = await contract.methods.getUserTotalDeposits(userAccount).call();
    setText(totalDepositsEl, `${formatNumber(web3.utils.fromWei(totalDeposits, "ether"))} POL`);

    const totalWithdrawn = await contract.methods.getUserTotalWithdrawn(userAccount).call();
    setText(totalWithdrawnEl, `${formatNumber(web3.utils.fromWei(totalWithdrawn, "ether"))} POL`);

    const base = window.location.origin + window.location.pathname;
    refLink.value = `${base}?ref=${userAccount}`;

    const contractInfo = await contract.methods.getContractInfo().call();
    setText(totalStakedContractEl, `${formatNumber(web3.utils.fromWei(contractInfo[0], "ether"))} POL`);
    setText(totalRefBonusContractEl, `${formatNumber(web3.utils.fromWei(contractInfo[1], "ether"))} POL`);
    setText(totalUsersContractEl, Number(contractInfo[2]).toLocaleString());

    const downlinesObj = await contract.methods.getUserDownlineCount(userAccount).call();
    const bonusesObj = await contract.methods.getUserReferralTotalBonus(userAccount).call();

    const downlines = Object.values(downlinesObj).map(x => parseInt(x));
    const bonuses = Object.values(bonusesObj).map(x => parseFloat(web3.utils.fromWei(x, "ether")));

    const rewardsList = document.querySelectorAll(".rewards ul li");
    downlines.forEach((count, i) => {
      if (rewardsList[i]) {
        rewardsList[i].innerText =
          `Level ${i + 1} – ${count.toLocaleString()} downlines / ${formatNumber(bonuses[i])} POL`;
      }
    });

  } catch (err) {
    console.error("updateUI failed:", err);
  }
}
