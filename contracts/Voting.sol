// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title Voting
 * @notice A secure on-chain voting system with:
 *  - Voter whitelisting (admin approves eligible addresses)
 *  - One-vote-per-address enforcement
 *  - Time-bounded voting windows
 *  - Candidate management by admin
 *  - Full event log for auditability
 *  - Reentrancy protection and access control
 *
 * Threat model:
 *  - Prevents double voting
 *  - Prevents voting outside the election window
 *  - Prevents unauthorized candidate/voter registration
 *  - Results are publicly verifiable because every vote is an on-chain event
 */
contract Voting {
    // ---------- Errors (gas-efficient) ----------
    error NotAdmin();
    error ElectionNotActive();
    error ElectionAlreadyStarted();
    error ElectionStillActive();
    error AlreadyVoted();
    error NotRegistered();
    error InvalidCandidate();
    error InvalidTimeWindow();
    error ReentrantCall();

    // ---------- Types ----------
    struct Candidate {
        uint256 id;
        string name;
        string description;
        uint256 voteCount;
    }

    struct ElectionConfig {
        string title;
        uint256 startTime;
        uint256 endTime;
        bool finalized;
    }

    // ---------- State ----------
    address public immutable admin;
    ElectionConfig public election;

    uint256 private _candidateCounter;
    mapping(uint256 => Candidate) public candidates;
    uint256[] public candidateIds;

    mapping(address => bool) public isRegistered;
    mapping(address => bool) public hasVoted;
    mapping(address => uint256) public voteOf; // voter => candidateId (0 if none)

    uint256 public totalVotes;
    uint256 public totalRegistered;

    // Simple reentrancy guard
    uint256 private _locked = 1;

    // ---------- Events ----------
    event ElectionConfigured(string title, uint256 startTime, uint256 endTime);
    event CandidateAdded(uint256 indexed id, string name);
    event VoterRegistered(address indexed voter);
    event VoterBatchRegistered(uint256 count);
    event VoteCast(address indexed voter, uint256 indexed candidateId, uint256 timestamp);
    event ElectionFinalized(uint256 indexed winnerId, uint256 winnerVotes);

    // ---------- Modifiers ----------
    modifier onlyAdmin() {
        if (msg.sender != admin) revert NotAdmin();
        _;
    }

    modifier nonReentrant() {
        if (_locked == 2) revert ReentrantCall();
        _locked = 2;
        _;
        _locked = 1;
    }

    // ---------- Constructor ----------
    constructor(string memory _title, uint256 _startTime, uint256 _endTime) {
        if (_startTime >= _endTime || _endTime <= block.timestamp) {
            revert InvalidTimeWindow();
        }
        admin = msg.sender;
        election = ElectionConfig({
            title: _title,
            startTime: _startTime,
            endTime: _endTime,
            finalized: false
        });
        emit ElectionConfigured(_title, _startTime, _endTime);
    }

    // ---------- Admin functions ----------

    /// @notice Add a candidate. Only allowed before the election starts.
    function addCandidate(string calldata _name, string calldata _description)
        external
        onlyAdmin
    {
        if (block.timestamp >= election.startTime) revert ElectionAlreadyStarted();

        _candidateCounter += 1;
        uint256 newId = _candidateCounter;
        candidates[newId] = Candidate({
            id: newId,
            name: _name,
            description: _description,
            voteCount: 0
        });
        candidateIds.push(newId);
        emit CandidateAdded(newId, _name);
    }

    /// @notice Register a single voter (whitelist).
    function registerVoter(address _voter) external onlyAdmin {
        if (!isRegistered[_voter]) {
            isRegistered[_voter] = true;
            totalRegistered += 1;
            emit VoterRegistered(_voter);
        }
    }

    /// @notice Batch register voters — saves gas vs. one-by-one.
    function registerVoters(address[] calldata _voters) external onlyAdmin {
        uint256 added;
        for (uint256 i = 0; i < _voters.length; i++) {
            if (!isRegistered[_voters[i]]) {
                isRegistered[_voters[i]] = true;
                added += 1;
                emit VoterRegistered(_voters[i]);
            }
        }
        totalRegistered += added;
        emit VoterBatchRegistered(added);
    }

    /// @notice Finalize the election after it ends and emit the winner.
    function finalizeElection() external onlyAdmin {
        if (block.timestamp < election.endTime) revert ElectionStillActive();
        election.finalized = true;

        (uint256 winnerId, uint256 winnerVotes) = getWinner();
        emit ElectionFinalized(winnerId, winnerVotes);
    }

    // ---------- Voter functions ----------

    /// @notice Cast a vote. One vote per registered address, within the time window.
    function castVote(uint256 _candidateId) external nonReentrant {
        if (block.timestamp < election.startTime || block.timestamp > election.endTime) {
            revert ElectionNotActive();
        }
        if (!isRegistered[msg.sender]) revert NotRegistered();
        if (hasVoted[msg.sender]) revert AlreadyVoted();
        if (candidates[_candidateId].id == 0) revert InvalidCandidate();

        hasVoted[msg.sender] = true;
        voteOf[msg.sender] = _candidateId;
        candidates[_candidateId].voteCount += 1;
        totalVotes += 1;

        emit VoteCast(msg.sender, _candidateId, block.timestamp);
    }

    // ---------- View functions ----------

    function getAllCandidates() external view returns (Candidate[] memory) {
        Candidate[] memory list = new Candidate[](candidateIds.length);
        for (uint256 i = 0; i < candidateIds.length; i++) {
            list[i] = candidates[candidateIds[i]];
        }
        return list;
    }

    function getWinner() public view returns (uint256 winnerId, uint256 winnerVotes) {
        for (uint256 i = 0; i < candidateIds.length; i++) {
            uint256 id = candidateIds[i];
            if (candidates[id].voteCount > winnerVotes) {
                winnerVotes = candidates[id].voteCount;
                winnerId = id;
            }
        }
    }

    function electionStatus() external view returns (string memory) {
        if (election.finalized) return "finalized";
        if (block.timestamp < election.startTime) return "pending";
        if (block.timestamp <= election.endTime) return "active";
        return "ended";
    }
}
