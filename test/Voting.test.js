// test/Voting.test.js
const { expect } = require("chai");
const { ethers, network } = require("hardhat");
const { anyValue } = require("@nomicfoundation/hardhat-chai-matchers/withArgs");

describe("Voting", function () {
  let Voting, voting, admin, alice, bob, carol, mallory;
  let startTime, endTime;

  beforeEach(async function () {
    [admin, alice, bob, carol, mallory] = await ethers.getSigners();

    const block = await ethers.provider.getBlock("latest");
    startTime = block.timestamp + 100;
    endTime = startTime + 3600;

    Voting = await ethers.getContractFactory("Voting");
    voting = await Voting.connect(admin).deploy("Test Election", startTime, endTime);
    await voting.waitForDeployment();
  });

  describe("Deployment", function () {
    it("sets admin correctly", async function () {
      expect(await voting.admin()).to.equal(admin.address);
    });

    it("rejects invalid time window", async function () {
      const now = (await ethers.provider.getBlock("latest")).timestamp;
      await expect(
        Voting.deploy("Bad", now - 10, now - 5)
      ).to.be.revertedWithCustomError(voting, "InvalidTimeWindow");
    });
  });

  describe("Candidate management", function () {
    it("allows admin to add candidates before start", async function () {
      await expect(voting.addCandidate("Alice", "Platform A"))
        .to.emit(voting, "CandidateAdded")
        .withArgs(1, "Alice");
      const list = await voting.getAllCandidates();
      expect(list.length).to.equal(1);
      expect(list[0].name).to.equal("Alice");
    });

    it("rejects non-admin candidate additions", async function () {
      await expect(
        voting.connect(alice).addCandidate("Eve", "Evil")
      ).to.be.revertedWithCustomError(voting, "NotAdmin");
    });

    it("rejects candidate additions after election starts", async function () {
      await network.provider.send("evm_increaseTime", [200]);
      await network.provider.send("evm_mine");
      await expect(
        voting.addCandidate("LateEntry", "too late")
      ).to.be.revertedWithCustomError(voting, "ElectionAlreadyStarted");
    });
  });

  describe("Voter registration", function () {
    it("registers a single voter", async function () {
      await expect(voting.registerVoter(alice.address))
        .to.emit(voting, "VoterRegistered")
        .withArgs(alice.address);
      expect(await voting.isRegistered(alice.address)).to.equal(true);
      expect(await voting.totalRegistered()).to.equal(1);
    });

    it("batch registers voters without double-counting", async function () {
      await voting.registerVoters([alice.address, bob.address, alice.address]);
      expect(await voting.totalRegistered()).to.equal(2);
    });

    it("blocks non-admin from registering voters", async function () {
      await expect(
        voting.connect(mallory).registerVoter(mallory.address)
      ).to.be.revertedWithCustomError(voting, "NotAdmin");
    });
  });

  describe("Voting", function () {
    beforeEach(async function () {
      await voting.addCandidate("Alice", "A");
      await voting.addCandidate("Bob", "B");
      await voting.registerVoters([alice.address, bob.address, carol.address]);
      await network.provider.send("evm_increaseTime", [150]);
      await network.provider.send("evm_mine");
    });

    it("lets registered voters cast a vote", async function () {
      await expect(voting.connect(alice).castVote(1))
        .to.emit(voting, "VoteCast")
        .withArgs(alice.address, 1, anyValue);
      expect(await voting.hasVoted(alice.address)).to.equal(true);
      expect(await voting.totalVotes()).to.equal(1);
    });

    it("prevents double voting", async function () {
      await voting.connect(alice).castVote(1);
      await expect(
        voting.connect(alice).castVote(2)
      ).to.be.revertedWithCustomError(voting, "AlreadyVoted");
    });

    it("prevents unregistered voters from voting", async function () {
      await expect(
        voting.connect(mallory).castVote(1)
      ).to.be.revertedWithCustomError(voting, "NotRegistered");
    });

    it("rejects votes for invalid candidate", async function () {
      await expect(
        voting.connect(alice).castVote(99)
      ).to.be.revertedWithCustomError(voting, "InvalidCandidate");
    });

    it("rejects votes outside the active window", async function () {
      await network.provider.send("evm_increaseTime", [4000]);
      await network.provider.send("evm_mine");
      await expect(
        voting.connect(alice).castVote(1)
      ).to.be.revertedWithCustomError(voting, "ElectionNotActive");
    });

    it("computes the winner correctly", async function () {
      await voting.connect(alice).castVote(1);
      await voting.connect(bob).castVote(1);
      await voting.connect(carol).castVote(2);
      const [winnerId, winnerVotes] = await voting.getWinner();
      expect(winnerId).to.equal(1);
      expect(winnerVotes).to.equal(2);
    });
  });

  describe("Finalization", function () {
    it("can only be finalized after end time", async function () {
      await expect(
        voting.finalizeElection()
      ).to.be.revertedWithCustomError(voting, "ElectionStillActive");
    });

    it("emits winner on finalization", async function () {
      await voting.addCandidate("Alice", "A");
      await voting.registerVoter(alice.address);
      await network.provider.send("evm_increaseTime", [150]);
      await network.provider.send("evm_mine");
      await voting.connect(alice).castVote(1);

      await network.provider.send("evm_increaseTime", [4000]);
      await network.provider.send("evm_mine");

      await expect(voting.finalizeElection())
        .to.emit(voting, "ElectionFinalized")
        .withArgs(1, 1);
    });
  });
});
