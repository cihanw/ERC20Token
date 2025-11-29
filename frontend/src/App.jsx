import { useEffect, useState } from "react";
import {
  BrowserProvider,
  Contract,
  formatUnits,
  parseUnits,
} from "ethers";
import cihanLogo from "./assets/cihan-token.png";


const TOKEN_ADDRESS = import.meta.env.VITE_TOKEN_ADDRESS;
const ENERGY_SHARE_ADDRESS = import.meta.env.VITE_ENERGY_SHARE_ADDRESS;

// Sadece ihtiyacımız olan fonksiyonlar için minimal ABI
const tokenAbi = [
  "function name() view returns (string)",
  "function symbol() view returns (string)",
  "function decimals() view returns (uint8)",
  "function balanceOf(address) view returns (uint256)",
  "function transfer(address to, uint256 amount) returns (bool)",
  "function approve(address spender, uint256 amount) returns (bool)",
  "function allowance(address owner, address spender) view returns (uint256)",

  "function mint(address to, uint256 amount)",
  "function burn(uint256 amount)",
];

const energyShareAbi = [
  "function token() view returns (address)",
  "function pricePerUnit() view returns (uint256)",
  "function setPricePerUnit(uint256 _pricePerUnit)",
  "function transferEnergy(address producer, uint256 energyAmount)",
];

function App() {
  const [provider, setProvider] = useState(null);
  const [signer, setSigner] = useState(null);
  const [account, setAccount] = useState(null);

  const [tokenSymbol, setTokenSymbol] = useState("CHN");
  const [decimals, setDecimals] = useState(18);
  const [balance, setBalance] = useState(null);

  // Transfer form state
  const [transferTo, setTransferTo] = useState("");
  const [transferAmount, setTransferAmount] = useState("");

  // Energy transfer form state
  const [producerAddress, setProducerAddress] = useState("");
  const [energyAmount, setEnergyAmount] = useState("");
  const [pricePerUnit, setPricePerUnit] = useState(null); // CHN cinsinden (string)
  const [status, setStatus] = useState("");
  // Mint / Burn form state
  const [mintTo, setMintTo] = useState("");
  const [mintAmount, setMintAmount] = useState("");
  const [burnAmount, setBurnAmount] = useState("");


  // MetaMask ile bağlan
  const connectWallet = async () => {
    try {
      if (!window.ethereum) {
        alert("Lütfen MetaMask kurun.");
        return;
      }

      const _provider = new BrowserProvider(window.ethereum);
      await _provider.send("eth_requestAccounts", []);
      const _signer = await _provider.getSigner();
      const address = await _signer.getAddress();

      setProvider(_provider);
      setSigner(_signer);
      setAccount(address);

      setStatus("Cüzdan bağlandı: " + address);
    } catch (err) {
      console.error(err);
      setStatus("Cüzdan bağlanırken hata: " + err.message);
    }
  };

  // Kontrat instance'ları
  const getTokenContract = () => {
    if (!signer) return null;
    return new Contract(TOKEN_ADDRESS, tokenAbi, signer);
  };

  const getEnergyShareContract = () => {
    if (!signer) return null;
    return new Contract(ENERGY_SHARE_ADDRESS, energyShareAbi, signer);
  };

  // Bağlandıktan sonra token bilgilerini ve bakiyeyi yükle
  const loadTokenData = async () => {
    try {
      if (!signer) return;

      const token = getTokenContract();
      if (!token) return;

      const [sym, dec, rawBalance] = await Promise.all([
        token.symbol(),
        token.decimals(),
        token.balanceOf(await signer.getAddress()),
      ]);

      setTokenSymbol(sym);
      setDecimals(dec);
      setBalance(formatUnits(rawBalance, dec));

      const energy = getEnergyShareContract();
      if (energy) {
        const rawPrice = await energy.pricePerUnit();
        // pricePerUnit = CHN cinsinden, 18 decimal
        const priceReadable = formatUnits(rawPrice, dec);
        setPricePerUnit(priceReadable);
      }

      setStatus("Token ve enerji bilgileri yüklendi.");
    } catch (err) {
      console.error(err);
      setStatus("Token verileri yüklenirken hata: " + err.message);
    }
  };

  useEffect(() => {
    if (signer) {
      loadTokenData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signer]);

  // CHN transfer et
  const handleTransfer = async (e) => {
    e.preventDefault();
    try {
      if (!signer) {
        alert("Önce cüzdanı bağlayın.");
        return;
      }
      if (!transferTo || !transferAmount) {
        alert("Alıcı adresi ve miktar doldurulmalı.");
        return;
      }

      const token = getTokenContract();
      const amountWei = parseUnits(transferAmount, decimals);

      setStatus("Transfer işlemi gönderiliyor...");
      const tx = await token.transfer(transferTo, amountWei);
      await tx.wait();

      setStatus("Transfer başarılı. Tx hash: " + tx.hash);
      setTransferTo("");
      setTransferAmount("");
      await loadTokenData();
    } catch (err) {
      console.error(err);
      setStatus("Transfer hatası: " + err.message);
    }
  };

  // Enerji transferi: approve + transferEnergy
  const handleEnergyTransfer = async (e) => {
    e.preventDefault();
    try {
      if (!signer) {
        alert("Önce cüzdanı bağlayın.");
        return;
      }
      if (!producerAddress || !energyAmount) {
        alert("Producer adresi ve enerji miktarı gerekli.");
        return;
      }

      const token = getTokenContract();
      const energy = getEnergyShareContract();

      if (!token || !energy) {
        alert("Kontratlar yüklenemedi.");
        return;
      }

      // pricePerUnit'i kontrattan tekrar okuyalım (en güncel değer)
      const rawPrice = await energy.pricePerUnit(); // BigInt
      const energyUnits = BigInt(energyAmount);     // enerji birimi (integer)
      const cost = rawPrice * energyUnits;          // toplam CHN (wei)

      setStatus(
        `Önce approve, sonra transferEnergy çağrılıyor. Toplam maliyet: ${formatUnits(
          cost,
          decimals
        )} ${tokenSymbol}`
      );

      // 1) approve
      const approveTx = await token.approve(ENERGY_SHARE_ADDRESS, cost);
      await approveTx.wait();
      setStatus("Approve başarılı. Tx hash: " + approveTx.hash);

      // 2) transferEnergy
      const tx = await energy.transferEnergy(producerAddress, energyUnits);
      await tx.wait();

      setStatus("Enerji transferi başarılı. Tx hash: " + tx.hash);

      setEnergyAmount("");
      setProducerAddress("");
      await loadTokenData();
    } catch (err) {
      console.error(err);
      setStatus("Enerji transferi hatası: " + err.message);
    }
  };

  // Owner icin mint
  const handleMint = async (e) => {
    e.preventDefault();
    try {
      if (!signer) {
        alert("Önce cüzdanı bağlayın.");
        return;
      }
      if (!mintTo || !mintAmount) {
        alert("Mint yapılacak adres ve miktar gerekli.");
        return;
      }

      const token = getTokenContract();
      if (!token) {
        alert("Token kontratı yüklenmedi.");
        return;
      }

      const amountWei = parseUnits(mintAmount, decimals);

      setStatus(
        `Mint işlemi gönderiliyor: ${mintAmount} ${tokenSymbol} -> ${mintTo}`
      );

      const tx = await token.mint(mintTo, amountWei);
      await tx.wait();

      setStatus("Mint başarılı. Tx hash: " + tx.hash);
      setMintTo("");
      setMintAmount("");
      await loadTokenData();
    } catch (err) {
      console.error(err);
      setStatus("Mint hatası: " + err.message);
    }
  };

  // Burn (bağlı hesabın kendi bakiyesinden)
  const handleBurn = async (e) => {
    e.preventDefault();
    try {
      if (!signer) {
        alert("Önce cüzdanı bağlayın.");
        return;
      }
      if (!burnAmount) {
        alert("Burn miktarı gerekli.");
        return;
      }

      const token = getTokenContract();
      if (!token) {
        alert("Token kontratı yüklenmedi.");
        return;
      }

      const amountWei = parseUnits(burnAmount, decimals);

      setStatus(
        `Burn işlemi gönderiliyor: ${burnAmount} ${tokenSymbol} (bağlı hesaptan)`
      );

      const tx = await token.burn(amountWei);
      await tx.wait();

      setStatus("Burn başarılı. Tx hash: " + tx.hash);
      setBurnAmount("");
      await loadTokenData();
    } catch (err) {
      console.error(err);
      setStatus("Burn hatası: " + err.message);
    }
  };


  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#0f172a",
        color: "#e5e7eb",
        padding: "24px",
        fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
      }}
    >
      <div
        style={{
          maxWidth: "900px",
          margin: "0 auto",
          display: "flex",
          flexDirection: "column",
          gap: "24px",
        }}
      >
        <header
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderBottom: "1px solid #1f2937",
            paddingBottom: "16px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <img
              src={cihanLogo}
              alt="CihanToken Logo"
              style={{ width: "40px", height: "40px", borderRadius: "999px" }}
            />
            <div>
              <h1 style={{ fontSize: "24px", margin: 0 }}>CihanToken Energy dApp</h1>
              <p style={{ margin: 0, color: "#9ca3af", fontSize: "14px" }}>
                Sepolia üzerinde CHN ile enerji paylaşım senaryosu
              </p>
            </div>
          </div>

          <button
            onClick={connectWallet}
            style={{
              background: "#3b82f6",
              border: "none",
              borderRadius: "999px",
              padding: "10px 18px",
              color: "#fff",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            {account ? "Cüzdan Bağlı" : "Cüzdanı Bağla"}
          </button>
        </header>

        <section
          style={{
            display: "grid",
            gridTemplateColumns: "1.4fr 1.6fr",
            gap: "24px",
          }}
        >
          {/* Sol tarafta genel bilgiler */}
          <div
            style={{
              background: "#020617",
              borderRadius: "16px",
              padding: "16px 20px",
              border: "1px solid #1e293b",
            }}
          >
            <h2 style={{ marginTop: 0, fontSize: "18px" }}>Hesap & Bakiye</h2>
            <div style={{ fontSize: "14px", color: "#9ca3af" }}>
              <p>
                <strong>Bağlı hesap:</strong>{" "}
                {account ? (
                  <span style={{ color: "#e5e7eb" }}>{account}</span>
                ) : (
                  "Bağlı değil"
                )}
              </p>
              <p>
                <strong>Token adresi:</strong>{" "}
                <span style={{ fontSize: "12px" }}>{TOKEN_ADDRESS}</span>
              </p>
              <p>
                <strong>EnergyShare adresi:</strong>{" "}
                <span style={{ fontSize: "12px" }}>{ENERGY_SHARE_ADDRESS}</span>
              </p>
              <p>
                <strong>Bakiye:</strong>{" "}
                {balance !== null
                  ? `${balance} ${tokenSymbol}`
                  : "Bağlanıp yükleyin"}
              </p>
              <p>
                <strong>Enerji fiyatı (pricePerUnit):</strong>{" "}
                {pricePerUnit
                  ? `${pricePerUnit} ${tokenSymbol} / enerji birimi`
                  : "Yüklenmedi"}
              </p>
            </div>
            <button
              onClick={loadTokenData}
              style={{
                marginTop: "12px",
                background: "#111827",
                border: "1px solid #374151",
                borderRadius: "999px",
                padding: "8px 16px",
                color: "#e5e7eb",
                fontSize: "13px",
                cursor: "pointer",
              }}
            >
              Bakiyeyi Yenile
            </button>
          </div>

          {/* Sağ tarafta status */}
          <div
            style={{
              background: "#020617",
              borderRadius: "16px",
              padding: "16px 20px",
              border: "1px solid #1e293b",
            }}
          >
            <h2 style={{ marginTop: 0, fontSize: "18px" }}>Durum / Log</h2>
            <p style={{ fontSize: "14px", color: "#e5e7eb", whiteSpace: "pre-wrap" }}>
              {status || "Henüz işlem yok."}
            </p>
          </div>
        </section>

        {/* Formlar */}
        <section
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "24px",
          }}
        >
          {/* CHN Transfer Formu */}
          <div
            style={{
              background: "#020617",
              borderRadius: "16px",
              padding: "16px 20px",
              border: "1px solid #1e293b",
            }}
          >
            <h2 style={{ marginTop: 0, fontSize: "18px" }}>
              {tokenSymbol} Transferi
            </h2>
            <form
              onSubmit={handleTransfer}
              style={{ display: "flex", flexDirection: "column", gap: "10px" }}
            >
              <label style={{ fontSize: "13px" }}>
                Alıcı Adresi
                <input
                  type="text"
                  value={transferTo}
                  onChange={(e) => setTransferTo(e.target.value)}
                  placeholder="0x..."
                  style={{
                    width: "100%",
                    marginTop: "4px",
                    padding: "8px",
                    borderRadius: "8px",
                    border: "1px solid #374151",
                    background: "#020617",
                    color: "#e5e7eb",
                    fontSize: "13px",
                  }}
                />
              </label>

              <label style={{ fontSize: "13px" }}>
                Miktar ({tokenSymbol})
                <input
                  type="number"
                  min="0"
                  step="0.0001"
                  value={transferAmount}
                  onChange={(e) => setTransferAmount(e.target.value)}
                  placeholder="Örn: 10"
                  style={{
                    width: "100%",
                    marginTop: "4px",
                    padding: "8px",
                    borderRadius: "8px",
                    border: "1px solid #374151",
                    background: "#020617",
                    color: "#e5e7eb",
                    fontSize: "13px",
                  }}
                />
              </label>

              <button
                type="submit"
                style={{
                  marginTop: "8px",
                  background: "#22c55e",
                  border: "none",
                  borderRadius: "999px",
                  padding: "8px 16px",
                  color: "#022c22",
                  fontWeight: 600,
                  cursor: "pointer",
                  fontSize: "14px",
                }}
              >
                Transfer Et
              </button>
            </form>
          </div>

          {/* Enerji Transfer Formu */}
          <div
            style={{
              background: "#020617",
              borderRadius: "16px",
              padding: "16px 20px",
              border: "1px solid #1e293b",
            }}
          >
            {/* Mint / Burn Formlari */}
            <section
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "24px",
              }}
            >
              {/* Mint Formu */}
              <div
                style={{
                  background: "#020617",
                  borderRadius: "16px",
                  padding: "16px 20px",
                  border: "1px solid #1e293b",
                }}
              >
                <h2 style={{ marginTop: 0, fontSize: "18px" }}>
                  Mint (sadece owner)
                </h2>
                <p style={{ fontSize: "12px", color: "#9ca3af" }}>
                  Bu fonksiyon sadece kontrat owner&#39;ı tarafından çalıştırılabilir.
                  Owner değilseniz işlem revert eder.
                </p>
                <form
                  onSubmit={handleMint}
                  style={{ display: "flex", flexDirection: "column", gap: "10px" }}
                >
                  <label style={{ fontSize: "13px" }}>
                    Mint edilecek adres
                    <input
                      type="text"
                      value={mintTo}
                      onChange={(e) => setMintTo(e.target.value)}
                      placeholder="0x..."
                      style={{
                        width: "100%",
                        marginTop: "4px",
                        padding: "8px",
                        borderRadius: "8px",
                        border: "1px solid #374151",
                        background: "#020617",
                        color: "#e5e7eb",
                        fontSize: "13px",
                      }}
                    />
                  </label>

                  <label style={{ fontSize: "13px" }}>
                    Miktar ({tokenSymbol})
                    <input
                      type="number"
                      min="0"
                      step="0.0001"
                      value={mintAmount}
                      onChange={(e) => setMintAmount(e.target.value)}
                      placeholder="Örn: 50"
                      style={{
                        width: "100%",
                        marginTop: "4px",
                        padding: "8px",
                        borderRadius: "8px",
                        border: "1px solid #374151",
                        background: "#020617",
                        color: "#e5e7eb",
                        fontSize: "13px",
                      }}
                    />
                  </label>

                  <button
                    type="submit"
                    style={{
                      marginTop: "8px",
                      background: "#a855f7",
                      border: "none",
                      borderRadius: "999px",
                      padding: "8px 16px",
                      color: "#f9fafb",
                      fontWeight: 600,
                      cursor: "pointer",
                      fontSize: "14px",
                    }}
                  >
                    Mint Et
                  </button>
                </form>
              </div>

              {/* Burn Formu */}
              <div
                style={{
                  background: "#020617",
                  borderRadius: "16px",
                  padding: "16px 20px",
                  border: "1px solid #1e293b",
                }}
              >
                <h2 style={{ marginTop: 0, fontSize: "18px" }}>Burn</h2>
                <p style={{ fontSize: "12px", color: "#9ca3af" }}>
                  Bağlı olan hesap kendi bakiyesinden token yakar.
                </p>
                <form
                  onSubmit={handleBurn}
                  style={{ display: "flex", flexDirection: "column", gap: "10px" }}
                >
                  <label style={{ fontSize: "13px" }}>
                    Yakılacak miktar ({tokenSymbol})
                    <input
                      type="number"
                      min="0"
                      step="0.0001"
                      value={burnAmount}
                      onChange={(e) => setBurnAmount(e.target.value)}
                      placeholder="Örn: 10"
                      style={{
                        width: "100%",
                        marginTop: "4px",
                        padding: "8px",
                        borderRadius: "8px",
                        border: "1px solid #374151",
                        background: "#020617",
                        color: "#e5e7eb",
                        fontSize: "13px",
                      }}
                    />
                  </label>

                  <button
                    type="submit"
                    style={{
                      marginTop: "8px",
                      background: "#ef4444",
                      border: "none",
                      borderRadius: "999px",
                      padding: "8px 16px",
                      color: "#f9fafb",
                      fontWeight: 600,
                      cursor: "pointer",
                      fontSize: "14px",
                    }}
                  >
                    Burn Et
                  </button>
                </form>
              </div>
            </section>

            <h2 style={{ marginTop: 0, fontSize: "18px" }}>
              Enerji Transferi (transferEnergy)
            </h2>
            <form
              onSubmit={handleEnergyTransfer}
              style={{ display: "flex", flexDirection: "column", gap: "10px" }}
            >
              <label style={{ fontSize: "13px" }}>
                Producer (Üretici) Adresi
                <input
                  type="text"
                  value={producerAddress}
                  onChange={(e) => setProducerAddress(e.target.value)}
                  placeholder="Producer cüzdan adresi (ör: Hesap 1)"
                  style={{
                    width: "100%",
                    marginTop: "4px",
                    padding: "8px",
                    borderRadius: "8px",
                    border: "1px solid #374151",
                    background: "#020617",
                    color: "#e5e7eb",
                    fontSize: "13px",
                  }}
                />
              </label>

              <label style={{ fontSize: "13px" }}>
                Enerji Miktarı (integer)
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={energyAmount}
                  onChange={(e) => setEnergyAmount(e.target.value)}
                  placeholder="Örn: 3"
                  style={{
                    width: "100%",
                    marginTop: "4px",
                    padding: "8px",
                    borderRadius: "8px",
                    border: "1px solid #374151",
                    background: "#020617",
                    color: "#e5e7eb",
                    fontSize: "13px",
                  }}
                />
              </label>

              {pricePerUnit && energyAmount && (
                <p style={{ fontSize: "12px", color: "#9ca3af" }}>
                  Tahmini maliyet:{" "}
                  {Number(pricePerUnit) * Number(energyAmount)} {tokenSymbol}
                  {" (yaklaşık değer)"}
                </p>
              )}

              <button
                type="submit"
                style={{
                  marginTop: "8px",
                  background: "#f97316",
                  border: "none",
                  borderRadius: "999px",
                  padding: "8px 16px",
                  color: "#111827",
                  fontWeight: 600,
                  cursor: "pointer",
                  fontSize: "14px",
                }}
              >
                Approve + transferEnergy
              </button>
            </form>
          </div>
        </section>
      </div>
    </div>
  );
}

export default App;
